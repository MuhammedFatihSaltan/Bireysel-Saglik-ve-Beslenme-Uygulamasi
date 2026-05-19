import React, { useState, useEffect, useRef } from 'react';
import { UploadCloud, X, RefreshCw, Activity, Flame, Beef, Wheat, Droplets, CheckCircle, Image as ImageIcon, Sparkles, ChevronLeft, Trash2, Download, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';

const KaloriAnalizPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [category, setCategory] = useState('Öğle');
  const [portionSize, setPortionSize] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    const fetchUserAndHistory = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);

      if (user) {
        const { data, error } = await supabase
          .from('kalori_analiz_gecmisi')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
        
        if (!error && data) {
          // Sync database data to history state
          const formattedData = data.map(item => ({
            id: item.id,
            date: item.created_at,
            category: item.ogun,
            yiyecek: item.yiyecek_ismi,
            gramaj: item.gramaj,
            kalori: item.kalori,
            protein: item.protein,
            karbonhidrat: item.karbonhidrat,
            yag: item.yag,
            kisa_analiz: item.kisa_analiz
          }));
          setHistory(formattedData);
        }
      } else {
        // Fallback to localStorage if no user
        const savedHistory = localStorage.getItem('kaloriHistory');
        if (savedHistory) {
          setHistory(JSON.parse(savedHistory));
        }
      }
    };
    fetchUserAndHistory();
  }, []);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileChange(e.target.files[0]);
    }
  };

  const handleFileChange = (file) => {
    setError(null);
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError("Sadece JPG, PNG ve WEBP formatları desteklenmektedir.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Dosya boyutu 5MB'dan küçük olmalıdır.");
      return;
    }
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setAnalysisResult(null); // Reset previous result when new image loaded
  };

  const convertToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = error => reject(error);
    });
  };

  const handleAnalyze = async () => {
    if (!imageFile) return;
    setIsLoading(true);
    setError(null);

    try {
      const apiKey = import.meta.env.VITE_GROQ_API_KEY;
      if (!apiKey) {
        throw new Error(".env.local dosyasındaki VITE_GROQ_API_KEY bulunamadı.");
      }

      const base64Image = await convertToBase64(imageFile);
      const prompt = `Lütfen görseldeki TÜM yiyecekleri ayrı ayrı tespit et. Toplam tahmini gramajını ve toplam kalorisini hesapla.
${portionSize ? `ÖNEMLİ: Kullanıcı bu yemeğin ${portionSize} kişilik olduğunu belirtti. Lütfen kalori, protein, karbonhidrat ve yağ değerlerini ${portionSize}'e bölerek SADECE 1 KİŞİLİK porsiyon için değerleri ver.` : `Görseldeki toplam miktarın değerlerini hesapla.`}
Yanıtı SADECE geçerli bir JSON formatında ver. Başka hiçbir açıklama yazma.
Format şu şekilde olmalı:
{
  "yiyecek": "Tespit edilen tüm yiyecekler (Örn: Izgara Somon, Kuşkonmaz, Patates Püresi)",
  "gramaj": "Tahmini Gram",
  "kalori": 350,
  "protein": "20",
  "karbonhidrat": "30",
  "yag": "15",
  "kisa_analiz": "Tabaktaki yiyeceklerin genel değerlendirmesi (2-3 cümle)",
  "porsiyon_onerisi": "Görseldeki miktar tahmini X kişiliktir.",
  "saglik_skoru": 7,
  "alternatif_oneri": "Bu yemeğin daha sağlıklı versiyonu için yapılması gerekenler..."
}`;

      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "meta-llama/llama-4-scout-17b-16e-instruct",
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: `data:${imageFile.type};base64,${base64Image}` } }
              ]
            }
          ],
          temperature: 0.1,
          max_tokens: 1024,
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error?.message || "API bağlantı hatası, tekrar deneyin.");
      }

      const data = await response.json();
      let aiContent = data.choices[0].message.content;
      
      // Attempt to clean JSON if AI adds markdown backticks
      aiContent = aiContent.replace(/```json\n/g, '').replace(/```/g, '').trim();
      
      let parsedResult;
      try {
        parsedResult = JSON.parse(aiContent);
      } catch {
        throw new Error("Bu görselde yiyecek net tespit edilemedi veya API format hatası.");
      }

      setAnalysisResult(parsedResult);

      // Save to History (localStorage)
      const newHistoryItem = {
        id: Date.now(),
        date: new Date().toISOString(),
        category: category,
        ...parsedResult
      };
      const updatedHistory = [newHistoryItem, ...history].slice(0, 50); // Keep last 50
      setHistory(updatedHistory);
      localStorage.setItem('kaloriHistory', JSON.stringify(updatedHistory));

      // Save to Supabase if user logged in
      if (user) {
        try {
          await supabase.from('kalori_analiz_gecmisi').insert([
            {
              user_id: user.id,
              yiyecek_ismi: parsedResult.yiyecek,
              ogun: category,
              gramaj: parsedResult.gramaj,
              kalori: parsedResult.kalori,
              protein: parsedResult.protein,
              karbonhidrat: parsedResult.karbonhidrat,
              yag: parsedResult.yag,
              kisa_analiz: parsedResult.kisa_analiz
            }
          ]);
        } catch (dbError) {
          console.error("Supabase kaydetme hatası:", dbError);
        }
      }

    } catch (err) {
      setError(err.message || "Görsel net değil, lütfen daha iyi bir fotoğraf yükleyin.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClear = () => {
    setImageFile(null);
    setPreviewUrl(null);
    setAnalysisResult(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-background text-white flex flex-col pt-6 px-6 pb-20">
      
      {/* Header */}
      <div className="max-w-[1100px] w-full mx-auto flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/home')}
            className="p-2 rounded-full hover:bg-white/10 transition-colors"
          >
            <ArrowLeft size={20} className="text-gray-400 hover:text-white" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#7c3aed] to-[#2DD4BF] flex items-center justify-center shadow-[0_0_15px_rgba(124,58,237,0.3)]">
              <Sparkles size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-white font-bold text-[18px] leading-tight">AI Kalori Analiz</h1>
              <p className="text-gray-400 text-[13px]">Fotoğraf ile Yapay Zeka Destekli Besin Değerlendirmesi</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1100px] w-full mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Upload & Actions */}
        <div className="lg:col-span-1 flex flex-col gap-6">
          <div className="bg-[#161a28]/80 border border-white/5 rounded-3xl p-6 shadow-xl backdrop-blur-md">
            
            <h2 className="text-[17px] font-bold text-white mb-4">Görsel Yükle</h2>
            
            {/* Category and Portion Filters */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-gray-400 text-xs uppercase tracking-wider mb-2">Öğün</label>
                <select 
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-[#0B0D17] border border-white/10 rounded-xl px-4 py-3 text-white text-[14px] focus:outline-none focus:border-[#7c3aed]/50 transition-colors"
                >
                  <option value="Kahvaltı">Kahvaltı</option>
                  <option value="Öğle">Öğle Yemeği</option>
                  <option value="Akşam">Akşam Yemeği</option>
                  <option value="Ara Öğün">Ara Öğün</option>
                </select>
              </div>
              <div>
                <label className="block text-gray-400 text-xs uppercase tracking-wider mb-2">Kaç Kişilik?</label>
                <input 
                  type="number"
                  placeholder="Opsiyonel"
                  value={portionSize}
                  onChange={(e) => setPortionSize(e.target.value)}
                  min="1"
                  className="w-full bg-[#0B0D17] border border-white/10 rounded-xl px-4 py-3 text-white text-[14px] focus:outline-none focus:border-[#7c3aed]/50 transition-colors placeholder:text-gray-600"
                />
              </div>
            </div>

            {/* Drop Zone */}
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !previewUrl && fileInputRef.current?.click()}
              className={`relative border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center transition-all duration-300 ${
                isDragging ? 'border-[#7c3aed] bg-[#7c3aed]/10' : 
                previewUrl ? 'border-white/10 bg-[#0B0D17]/50' : 
                'border-white/20 bg-[#0B0D17] hover:border-[#7c3aed]/50 hover:bg-[#161a28] cursor-pointer'
              }`}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileInput} 
                accept="image/jpeg, image/png, image/webp" 
                className="hidden" 
              />

              {previewUrl ? (
                <div className="relative w-full h-48 rounded-xl overflow-hidden group">
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button 
                      onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
                      className="px-4 py-2 bg-white/20 rounded-lg text-white font-medium hover:bg-white/30 backdrop-blur-sm"
                    >
                      Görseli Değiştir
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="w-16 h-16 rounded-full bg-[#7c3aed]/10 flex items-center justify-center mb-4">
                    <UploadCloud size={32} className="text-[#7c3aed]" />
                  </div>
                  <p className="text-white font-medium text-[15px] mb-2">Fotoğrafı buraya sürükleyin</p>
                  <p className="text-gray-400 text-[13px]">veya <span className="text-[#7c3aed] underline">tıklayarak seçin</span></p>
                  <p className="text-gray-500 text-[11px] mt-4">JPG, PNG, WEBP (Max 5MB)</p>
                </>
              )}
            </div>

            {/* Error Message */}
            {error && (
              <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-[13px] flex items-start gap-2">
                <X size={16} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-6 flex gap-3">
              <button
                onClick={handleClear}
                disabled={!imageFile && !analysisResult}
                className="flex-1 py-3.5 rounded-xl font-bold text-[14px] bg-[#0B0D17] border border-white/10 text-gray-400 hover:text-white hover:border-white/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <Trash2 size={16} /> Temizle
              </button>
              
              <button
                onClick={handleAnalyze}
                disabled={!imageFile || isLoading}
                className="flex-[2] py-3.5 rounded-xl font-bold text-[14px] bg-gradient-to-r from-[#7c3aed] to-[#2DD4BF] text-white shadow-[0_0_20px_rgba(124,58,237,0.3)] hover:shadow-[0_0_30px_rgba(124,58,237,0.5)] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <><RefreshCw size={18} className="animate-spin" /> Analiz Ediliyor...</>
                ) : (
                  <><Sparkles size={18} /> Analiz Et</>
                )}
              </button>
            </div>

          </div>
        </div>

        {/* Right Column: Results & History */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          
          {/* Analysis Result Area */}
          <div className="bg-[#161a28]/80 border border-white/5 rounded-3xl p-8 shadow-xl backdrop-blur-md min-h-[400px] relative overflow-hidden flex flex-col">
            
            {!analysisResult && !isLoading && (
              <div className="flex-1 flex flex-col items-center justify-center text-center opacity-40">
                <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-6">
                  <ImageIcon size={48} className="text-gray-400" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Analiz Bekleniyor</h3>
                <p className="text-gray-400 max-w-sm">Bir yiyecek fotoğrafı yükleyin ve yapay zekanın kalori ve makro değerlerini hesaplamasını bekleyin.</p>
              </div>
            )}

            {isLoading && (
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                {/* Skeleton/Spinner */}
                <div className="relative w-32 h-32 mb-8">
                  <div className="absolute inset-0 rounded-full border-4 border-white/10"></div>
                  <div className="absolute inset-0 rounded-full border-4 border-[#7c3aed] border-t-transparent animate-spin"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Sparkles size={32} className="text-[#2DD4BF] animate-pulse" />
                  </div>
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Yapay Zeka İnceliyor...</h3>
                <p className="text-gray-400">Görsel taranıyor, porsiyon ve kalori hesaplanıyor.</p>
              </div>
            )}

            {analysisResult && !isLoading && (
              <div className="animate-fadeIn flex flex-col h-full">
                {/* Glow Background */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-[#7c3aed]/10 rounded-full blur-[80px] pointer-events-none" />
                
                {/* Header info */}
                <div className="flex justify-between items-start mb-8 relative z-10">
                  <div>
                    <h2 className="text-3xl font-black text-white tracking-tight mb-2">{analysisResult.yiyecek}</h2>
                    <div className="flex items-center gap-3 text-gray-400 text-sm">
                      <span className="flex items-center gap-1 bg-white/5 px-3 py-1 rounded-full"><Activity size={14}/> {analysisResult.gramaj}</span>
                      {analysisResult.saglik_skoru && (
                        <span className="flex items-center gap-1 bg-[#2DD4BF]/10 text-[#2DD4BF] px-3 py-1 rounded-full">
                          <CheckCircle size={14}/> Sağlık Skoru: {analysisResult.saglik_skoru}/10
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[4rem] font-black leading-none bg-gradient-to-br from-[#7c3aed] to-[#2DD4BF] bg-clip-text text-transparent drop-shadow-lg">
                      {analysisResult.kalori}
                    </div>
                    <span className="text-gray-400 font-semibold uppercase tracking-widest text-xs">KCAL</span>
                  </div>
                </div>

                {/* Macros */}
                <div className="grid grid-cols-3 gap-4 mb-8 relative z-10">
                  <div className="bg-[#0B0D17] border border-white/5 rounded-2xl p-4">
                    <div className="flex items-center gap-2 text-gray-400 mb-3 text-sm font-semibold">
                      <Beef size={16} className="text-red-400" /> Protein
                    </div>
                    <div className="text-2xl font-bold text-white mb-2">{analysisResult.protein}g</div>
                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-red-400 rounded-full" style={{ width: 'min(100%, 70%)' }} />
                    </div>
                  </div>
                  <div className="bg-[#0B0D17] border border-white/5 rounded-2xl p-4">
                    <div className="flex items-center gap-2 text-gray-400 mb-3 text-sm font-semibold">
                      <Wheat size={16} className="text-yellow-400" /> Karbonhidrat
                    </div>
                    <div className="text-2xl font-bold text-white mb-2">{analysisResult.karbonhidrat}g</div>
                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-yellow-400 rounded-full" style={{ width: 'min(100%, 60%)' }} />
                    </div>
                  </div>
                  <div className="bg-[#0B0D17] border border-white/5 rounded-2xl p-4">
                    <div className="flex items-center gap-2 text-gray-400 mb-3 text-sm font-semibold">
                      <Droplets size={16} className="text-blue-400" /> Yağ
                    </div>
                    <div className="text-2xl font-bold text-white mb-2">{analysisResult.yag}g</div>
                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-400 rounded-full" style={{ width: 'min(100%, 40%)' }} />
                    </div>
                  </div>
                </div>

                {/* AI Report Card */}
                <div className="flex flex-col gap-4 relative z-10 flex-1">
                  <div className="flex-1 bg-gradient-to-br from-[#7c3aed]/10 to-[#2DD4BF]/5 border border-[#7c3aed]/20 rounded-2xl p-6 flex flex-col justify-center">
                    <div className="flex items-center gap-2 mb-3">
                      <Sparkles size={18} className="text-[#7c3aed]" />
                      <h4 className="text-white font-bold text-sm uppercase tracking-wider">AI Değerlendirmesi</h4>
                    </div>
                    <p className="text-gray-300 leading-relaxed text-[15px]">
                      {analysisResult.kisa_analiz}
                    </p>
                    {analysisResult.porsiyon_onerisi && (
                      <div className="mt-4 pt-4 border-t border-white/10 text-[14px] text-gray-400">
                        <span className="text-[#2DD4BF] font-semibold mr-2">Porsiyon Tespiti:</span> 
                        {analysisResult.porsiyon_onerisi} {portionSize && <span className="text-[#7c3aed]">(Değerler {portionSize} kişiye bölünerek hesaplanmıştır)</span>}
                      </div>
                    )}
                  </div>

                  {analysisResult.alternatif_oneri && (
                    <div className="bg-[#0B0D17]/80 border border-[#2DD4BF]/20 rounded-2xl p-5">
                      <div className="flex items-center gap-2 mb-2">
                        <Activity size={16} className="text-[#2DD4BF]" />
                        <h4 className="text-[#2DD4BF] font-bold text-sm uppercase tracking-wider">Daha Sağlıklı Alternatifler</h4>
                      </div>
                      <p className="text-gray-400 text-[14px] leading-relaxed">
                        {analysisResult.alternatif_oneri}
                      </p>
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>

          {/* History List */}
          {history.length > 0 && (
            <div className="bg-[#161a28]/80 border border-white/5 rounded-3xl p-6 shadow-xl backdrop-blur-md">
              <h3 className="text-[17px] font-bold text-white mb-4 flex items-center gap-2">
                <Activity size={18} className="text-[#7c3aed]" /> Geçmiş Analizler
              </h3>
              <div className="flex flex-col gap-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                {history.map((item, index) => (
                  <div 
                    key={item.id || index} 
                    onClick={() => {
                      setAnalysisResult(item);
                      if (item.category) setCategory(item.category);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="flex flex-col p-4 rounded-xl bg-[#0B0D17] border border-white/5 hover:border-[#7c3aed]/50 hover:bg-white/5 cursor-pointer transition-all group relative"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-[#7c3aed]/10 flex items-center justify-center shrink-0 group-hover:bg-[#7c3aed]/20 transition-colors">
                          <Flame size={18} className="text-[#7c3aed]" />
                        </div>
                        <div>
                          <p className="text-white font-bold text-[14px] group-hover:text-[#2DD4BF] transition-colors">{item.yiyecek}</p>
                          <p className="text-gray-500 text-[12px]">{new Date(item.date).toLocaleString('tr-TR')} • {item.category || 'Öğün'}</p>
                          <div className="flex items-center gap-3 mt-1.5 opacity-90">
                            <span className="text-red-400/80 text-[11px] font-medium flex items-center gap-1"><Beef size={12} /> P: {item.protein}g</span>
                            <span className="text-yellow-400/80 text-[11px] font-medium flex items-center gap-1"><Wheat size={12} /> K: {item.karbonhidrat}g</span>
                            <span className="text-blue-400/80 text-[11px] font-medium flex items-center gap-1"><Droplets size={12} /> Y: {item.yag}g</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[#2DD4BF] font-black text-[16px]">{item.kalori} kcal</p>
                        <p className="text-gray-500 text-[11px]">{item.gramaj}</p>
                      </div>
                    </div>
                    
                    {/* Action Buttons */}
                    <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          const content = `Yemek Adı: ${item.yiyecek}\nÖğün: ${item.category || 'Öğün'}\nTarih: ${new Date(item.date).toLocaleString('tr-TR')}\n\nBESİN DEĞERLERİ:\nKalori: ${item.kalori} kcal\nGramaj: ${item.gramaj}\nProtein: ${item.protein}g\nKarbonhidrat: ${item.karbonhidrat}g\nYağ: ${item.yag}g\n\nAI DEĞERLENDİRMESİ:\n${item.kisa_analiz}\n\nSAĞLIK SKORU: ${item.saglik_skoru || '-'}/10\n\nALTERNATİF ÖNERİ: ${item.alternatif_oneri || '-'}`;
                          const blob = new Blob([content], { type: 'text/plain' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `kalori_analizi_${item.yiyecek.replace(/\s+/g, '_')}.txt`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="p-1.5 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 rounded-md transition-colors"
                        title="İndir"
                      >
                        <Download size={14} />
                      </button>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          const newHistory = history.filter(h => h.id !== item.id);
                          setHistory(newHistory);
                          localStorage.setItem('kaloriHistory', JSON.stringify(newHistory));
                        }}
                        className="p-1.5 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-md transition-colors"
                        title="Sil"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.02);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.2);
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.4s ease-out forwards;
        }
      `}</style>

    </div>
  );
};

export default KaloriAnalizPage;
