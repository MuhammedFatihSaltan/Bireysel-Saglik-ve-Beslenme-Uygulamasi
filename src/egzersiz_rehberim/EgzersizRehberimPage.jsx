import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { ArrowLeft, Sparkles, Dumbbell, Target, HeartPulse, Timer, AlertTriangle, Loader2, List, Search, Download, Trash2, ChevronLeft, ChevronRight, Save, Eraser, ClipboardList, X, PlayCircle, Flame } from 'lucide-react';

// Sabit örnek egzersiz listesi
const sampleExercises = [
  { id: 'ex1', name: 'Şınav (Push-up)', target: 'Göğüs, Arka Kol', type: 'Vücut Ağırlığı' },
  { id: 'ex2', name: 'Mekik (Crunch)', target: 'Karın', type: 'Vücut Ağırlığı' },
  { id: 'ex3', name: 'Squat', target: 'Bacak, Kalça', type: 'Vücut Ağırlığı' },
  { id: 'ex4', name: 'Plank', target: 'Merkez Bölge (Core)', type: 'Vücut Ağırlığı' },
  { id: 'ex5', name: 'Jumping Jacks', target: 'Kardiyo, Tüm Vücut', type: 'Kardiyo' },
  { id: 'ex6', name: 'Lunge', target: 'Bacak', type: 'Vücut Ağırlığı' },
  { id: 'ex7', name: 'Burpee', target: 'Tüm Vücut', type: 'Kardiyo' },
  { id: 'ex8', name: 'Mountain Climber', target: 'Kardiyo, Karın', type: 'Kardiyo' },
];

const EgzersizRehberimPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);
  const [aiResponse, setAiResponse] = useState(null); // Parse edilmiş JSON olacak
  const [rawAiResponse, setRawAiResponse] = useState(''); // Text hali
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState(null);
  const [selectedRecord, setSelectedRecord] = useState(null);
  
  const ITEMS_PER_PAGE = 5;

  // Form State
  const [formData, setFormData] = useState({
    targetCalorie: '',
    level: 'başlangıç',
    duration: '',
    injuries: '',
    selectedExercises: [],
  });

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUser(user);
        fetchHistory(user.id);
      } else {
        navigate('/');
      }
    };
    fetchUser();
  }, [navigate]);

  const fetchHistory = async (uid) => {
    setHistoryLoading(true);
    try {
      const { data, error } = await supabase
        .from('exercise_plans')
        .select('*')
        .eq('user_id', uid)
        .order('created_at', { ascending: false });
      if (!error) setHistory(data || []);
    } catch (e) {
      console.error('Geçmiş yüklenemedi:', e);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleDeleteHistory = async (id) => {
    if (!window.confirm('Bu planı silmek istediğinize emin misiniz?')) return;
    const { error } = await supabase.from('exercise_plans').delete().eq('id', id);
    if (!error) setHistory(prev => prev.filter(h => h.id !== id));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const toggleExerciseSelection = (exId) => {
    setFormData(prev => {
      const isSelected = prev.selectedExercises.includes(exId);
      if (isSelected) {
        return { ...prev, selectedExercises: prev.selectedExercises.filter(id => id !== exId) };
      } else {
        return { ...prev, selectedExercises: [...prev.selectedExercises, exId] };
      }
    });
  };

  const handleSaveManual = async () => {
    if (!user) return;
    if (!formData.targetCalorie) {
      setSaveMsg({ type: 'error', text: 'Lütfen kalori hedefini girin.' });
      setTimeout(() => setSaveMsg(null), 3000);
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from('exercise_plans')
        .insert([{
          user_id: user.id,
          target_calorie: parseInt(formData.targetCalorie),
          level: formData.level,
          duration: formData.duration ? parseInt(formData.duration) : null,
          injuries: formData.injuries || 'Yok',
          selected_exercises: formData.selectedExercises,
          ai_response: null, // AI generate edilmedi
        }]);
      if (error) throw error;
      setSaveMsg({ type: 'success', text: 'Geçmişe başarıyla kaydedildi!' });
      fetchHistory(user.id);
    } catch (e) {
      setSaveMsg({ type: 'error', text: 'Kayıt başarısız: ' + e.message });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveMsg(null), 3000);
    }
  };

  const handleClearForm = () => {
    setFormData({
      targetCalorie: '',
      level: 'başlangıç',
      duration: '',
      injuries: '',
      selectedExercises: [],
    });
    setSelectedRecord(null);
    setAiResponse(null);
    setRawAiResponse('');
  };

  const handleLoadRecord = (h) => {
    setFormData({
      targetCalorie: h.target_calorie ? String(h.target_calorie) : '',
      level: h.level || 'başlangıç',
      duration: h.duration ? String(h.duration) : '',
      injuries: h.injuries === 'Yok' ? '' : (h.injuries || ''),
      selectedExercises: h.selected_exercises || [],
    });
    setSelectedRecord(h);
    setAiResponse(null);
    setRawAiResponse('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGeneratePlan = async () => {
    if (!formData.targetCalorie) {
      alert("Lütfen günlük yakmak istediğiniz kalori miktarını girin.");
      return;
    }

    setLoading(true);
    setAiResponse(null);
    setRawAiResponse('');
    
    try {
      const apiKey = import.meta.env.VITE_GROQ_API_KEY || localStorage.getItem('hl_groq_api_key') || '';
      if (!apiKey) {
        throw new Error('Groq API Key bulunamadı.');
      }

      const selectedExNames = formData.selectedExercises
        .map(id => sampleExercises.find(ex => ex.id === id)?.name)
        .filter(Boolean)
        .join(', ');

      const prompt = `Sen bir fitness uzmanı ve kişisel antrenörsün. Amacın, kullanıcının günlük yakmak istediği kalori hedefine uygun, bilimsel temelli, güvenli ve uygulanabilir bir egzersiz programı oluşturmak. Programda ısınma, ana egzersizler ve soğuma olacak şekilde yapılandır.

Kullanıcının günlük yakmak istediği kalori: ${formData.targetCalorie} kcal
Kullanıcının seviyesi: ${formData.level}
Günlük Ayırabilecek Zaman: ${formData.duration ? formData.duration + ' dakika' : 'Belirtilmedi'}
Sakatlık/Hassasiyet: ${formData.injuries || 'yok'}
Kullanıcının Sevdiği/Seçtiği Örnek Egzersizler: ${selectedExNames || 'Belirtilmedi'}

Lütfen sadece evde ekipmansız yapılabilecek hareketlere öncelik ver. Her egzersizin kaç set ve tekrar yapılacağını veya ne kadar süre uygulanacağını belirt. Planda tahmini yakılan kalori miktarını ekle. Her hareket için YouTube kısa form video önerisi (arama linki formatında: "https://www.youtube.com/results?search_query=HAREKET+ADI+shorts") ekle.

Cevabı KESİNLİKLE VE SADECE aşağıdaki JSON formatında ver, hiçbir ekstra açıklama, markdown bloğu (\\\`\\\`\\\`json) veya metin ekleme. Sadece geçerli bir JSON nesnesi döndür:

{
  "plan_ozeti": "Kullanıcıya özel motive edici bir plan özeti",
  "tahmini_yakilan_kalori": 450,
  "isinma": [
    {"hareket": "Hareket Adı", "sure_tekrar": "30 saniye", "video_linki": "link"}
  ],
  "ana_egzersizler": [
    {"hareket": "Hareket Adı", "set": 3, "tekrar": 12, "video_linki": "link"}
  ],
  "soguma": [
    {"hareket": "Hareket Adı", "sure_tekrar": "60 saniye", "video_linki": "link"}
  ]
}`;

      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          messages: [
            { role: 'system', content: 'Sen sadece JSON döndüren bir API gibisin. Başka hiçbir metin üretme.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.5,
          max_tokens: 2048,
        }),
      });

      if (!groqRes.ok) {
        const errData = await groqRes.json();
        throw new Error(`Groq API Hatası: ${errData?.error?.message || groqRes.statusText}`);
      }

      const groqData = await groqRes.json();
      let responseText = groqData.choices[0]?.message?.content || '';
      
      // JSON temizleme (Eğer model inatla markdown eklerse)
      responseText = responseText.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();

      let parsedData;
      try {
        parsedData = JSON.parse(responseText);
      } catch (e) {
        console.error("JSON Parse Error:", e);
        throw new Error('Yapay zeka geçerli bir JSON formatı döndürmedi. Lütfen tekrar deneyin.');
      }

      setAiResponse(parsedData);
      setRawAiResponse(responseText);

      // Save to Supabase (Eğer seçili bir kayıttan gelmiyorsak)
      if (user && !selectedRecord) {
        const { error } = await supabase
          .from('exercise_plans')
          .insert([{
            user_id: user.id,
            target_calorie: parseInt(formData.targetCalorie),
            level: formData.level,
            duration: formData.duration ? parseInt(formData.duration) : null,
            injuries: formData.injuries || 'Yok',
            selected_exercises: formData.selectedExercises,
            ai_response: parsedData,
          }]);
        
        if (!error) {
          fetchHistory(user.id);
        }
      } else if (user && selectedRecord && !selectedRecord.ai_response) {
        // Seçili kaydı güncelle
        const { error } = await supabase
          .from('exercise_plans')
          .update({ ai_response: parsedData })
          .eq('id', selectedRecord.id);
        if (!error) fetchHistory(user.id);
      }

    } catch (error) {
      console.error(error);
      setRawAiResponse(`Bir hata oluştu: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-white pb-24">
      {/* Header */}
      <header className="border-b border-white/5 bg-background/80 backdrop-blur-md sticky top-0 z-50 flex justify-center">
        <div className="max-w-[1000px] w-full flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/home')}
              className="p-2 rounded-full hover:bg-white/10 transition-colors"
            >
              <ArrowLeft size={20} className="text-gray-400 hover:text-white" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#0891b2] to-[#2DD4BF] flex items-center justify-center shadow-[0_0_15px_rgba(45,212,191,0.3)]">
                <Dumbbell size={20} className="text-black" />
              </div>
              <div>
                <h1 className="text-white font-bold text-[18px] leading-tight">Egzersiz Rehberim</h1>
                <p className="text-gray-400 text-[13px]">Sana Özel Ev Antrenman Planı</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1000px] w-full mx-auto px-6 py-10 flex flex-col gap-10">
        
        {/* Hedef ve Profil Formu */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          <div className="flex flex-col gap-8">
            <div className="bg-[#161a28]/60 backdrop-blur-xl border border-white/5 rounded-3xl p-7 shadow-lg relative overflow-hidden group hover:border-[#0891b2]/30 transition-all duration-300">
              <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none">
                <Target size={120} />
              </div>
              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-white/5 relative z-10">
                <div className="p-2 bg-[#0891b2]/10 rounded-lg">
                  <Target className="text-[#2DD4BF]" size={20} />
                </div>
                <h2 className="text-white font-bold text-lg">Hedef ve Profil</h2>
              </div>
              
              <div className="flex flex-col gap-5 relative z-10">
                <div>
                  <label className="text-gray-400 text-sm mb-2 block">Yakmak İstenilen Günlük Kalori (kcal)</label>
                  <input 
                    type="number" 
                    name="targetCalorie" 
                    value={formData.targetCalorie} 
                    onChange={handleChange} 
                    placeholder="Örn: 500" 
                    className="w-full bg-[#0B0D17] border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[#2DD4BF]/50 transition-colors" 
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-gray-400 text-sm mb-2 block">Seviyeniz</label>
                    <select 
                      name="level" 
                      value={formData.level} 
                      onChange={handleChange} 
                      className="w-full bg-[#0B0D17] border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[#2DD4BF]/50 transition-colors appearance-none"
                    >
                      <option value="başlangıç">Başlangıç</option>
                      <option value="orta">Orta</option>
                      <option value="ileri">İleri</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-gray-400 text-sm mb-2 block">Günlük Süre (Dk)</label>
                    <input 
                      type="number" 
                      name="duration" 
                      value={formData.duration} 
                      onChange={handleChange} 
                      placeholder="Örn: 45" 
                      className="w-full bg-[#0B0D17] border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[#2DD4BF]/50 transition-colors" 
                    />
                  </div>
                </div>

                <div>
                  <label className="text-gray-400 text-sm mb-2 block">Sakatlık veya Hassasiyetiniz Var mı?</label>
                  <input 
                    type="text" 
                    name="injuries" 
                    value={formData.injuries} 
                    onChange={handleChange} 
                    placeholder="Örn: Bel fıtığı, Diz ağrısı (Yoksa boş bırakın)" 
                    className="w-full bg-[#0B0D17] border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[#2DD4BF]/50 transition-colors" 
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Örnek Egzersiz Seçimi */}
          <div className="bg-[#161a28]/60 backdrop-blur-xl border border-white/5 rounded-3xl p-7 shadow-lg flex flex-col hover:border-[#0891b2]/30 transition-all duration-300">
            <div className="flex items-center gap-3 mb-6 pb-4 border-b border-white/5">
              <div className="p-2 bg-[#0891b2]/10 rounded-lg">
                <HeartPulse className="text-[#2DD4BF]" size={20} />
              </div>
              <div>
                <h2 className="text-white font-bold text-lg">Örnek Egzersiz Tercihleri</h2>
                <p className="text-gray-400 text-xs mt-1">İlginizi çeken hareketleri seçin, programa dahil etmeye çalışalım.</p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 content-start max-h-[300px] overflow-y-auto pr-2" style={{ scrollbarWidth: 'thin', scrollbarColor: '#2DD4BF22 transparent' }}>
              {sampleExercises.map((ex) => {
                const isSelected = formData.selectedExercises.includes(ex.id);
                return (
                  <div 
                    key={ex.id}
                    onClick={() => toggleExerciseSelection(ex.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all duration-200 flex flex-col gap-1 ${
                      isSelected 
                        ? 'bg-[#0891b2]/20 border-[#2DD4BF]/50 shadow-[0_0_15px_rgba(45,212,191,0.1)]' 
                        : 'bg-[#0B0D17] border-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <span className={`font-semibold text-sm ${isSelected ? 'text-[#2DD4BF]' : 'text-white'}`}>{ex.name}</span>
                      {isSelected && <div className="w-2 h-2 rounded-full bg-[#2DD4BF] mt-1" />}
                    </div>
                    <span className="text-gray-500 text-[11px]">{ex.target}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Kontrol Butonları */}
        <div className="flex items-center justify-between bg-[#161a28]/40 border border-white/5 rounded-2xl p-5">
          <div className="flex items-center gap-2 min-h-[28px]">
            {saveMsg && (
              <div className={`flex items-center gap-2 text-sm px-4 py-2 rounded-xl animate-pulse ${
                saveMsg.type === 'success'
                  ? 'bg-[#2DD4BF]/10 text-[#2DD4BF] border border-[#2DD4BF]/20'
                  : 'bg-red-500/10 text-red-400 border border-red-500/20'
              }`}>
                {saveMsg.type === 'success' ? <Save size={15} /> : <AlertTriangle size={15} />}
                {saveMsg.text}
              </div>
            )}
            {selectedRecord && !saveMsg && (
              <div className="flex items-center gap-2 text-sm px-4 py-2 rounded-xl bg-[#0891b2]/10 text-[#2DD4BF] border border-[#2DD4BF]/20">
                <ClipboardList size={15} /> 
                Seçili Geçmiş Kaydı Yüklendi
              </div>
            )}
          </div>
          
          <div className="flex gap-3">
            <button
              onClick={handleClearForm}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-gray-400 font-semibold text-sm transition-all duration-200 hover:text-white"
            >
              <Eraser size={16} /> Temizle
            </button>
            <button
              onClick={handleSaveManual}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0891b2] to-[#2DD4BF] text-black font-semibold text-sm shadow-[0_0_16px_rgba(45,212,191,0.25)] hover:shadow-[0_0_24px_rgba(45,212,191,0.4)] hover:scale-[1.03] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'Kaydediliyor...' : 'Geçmişe Kaydet'}
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-4 mt-2">
          <button
            onClick={handleGeneratePlan}
            disabled={loading}
            className="flex items-center gap-3 px-10 py-5 rounded-full bg-gradient-to-r from-[#0D9488] to-[#2DD4BF] text-black font-black text-xl shadow-[0_0_30px_rgba(45,212,191,0.4)] hover:shadow-[0_0_45px_rgba(45,212,191,0.6)] hover:scale-[1.02] transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:scale-100 w-full md:w-auto justify-center"
          >
            {loading ? (
              <><Loader2 size={26} className="animate-spin" /> Egzersiz Planı Oluşturuluyor...</>
            ) : (
              <><Sparkles size={26} /> AI Egzersiz Planı Oluştur</>
            )}
          </button>

          {(aiResponse || rawAiResponse) && (
            <button
              onClick={() => { setAiResponse(null); setRawAiResponse(''); }}
              className="flex items-center gap-2 px-6 py-4 rounded-full border border-red-500/30 bg-red-500/10 text-red-400 font-semibold text-base hover:bg-red-500/20 hover:border-red-500/50 hover:scale-[1.02] transition-all duration-300 w-full md:w-auto justify-center"
            >
              <Eraser size={20} />
              Planı Temizle
            </button>
          )}
        </div>

        {/* AI Sonuç Alanı */}
        {(aiResponse || (rawAiResponse && !aiResponse)) && (
          <div className="mt-8 bg-[#161a28] border border-[#2DD4BF]/30 rounded-3xl p-8 shadow-[0_0_50px_rgba(45,212,191,0.15)] relative overflow-hidden" style={{ animation: 'fadeIn 0.5s ease-out' }}>
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#0891b2] to-[#2DD4BF]"></div>
            
            {aiResponse ? (
              <div className="flex flex-col gap-8">
                {/* Özet ve Kalori */}
                <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-center bg-[#0B0D17]/80 p-6 rounded-2xl border border-white/5">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="p-2 bg-[#2DD4BF]/20 rounded-lg">
                        <Sparkles className="text-[#2DD4BF]" size={20} />
                      </div>
                      <h2 className="text-xl font-bold text-white">Plan Özeti</h2>
                    </div>
                    <p className="text-gray-300 leading-relaxed text-[15px]">{aiResponse.plan_ozeti}</p>
                  </div>
                  
                  <div className="flex flex-col items-center justify-center p-5 bg-gradient-to-br from-[#0891b2]/20 to-[#2DD4BF]/20 rounded-2xl border border-[#2DD4BF]/30 min-w-[160px] shrink-0">
                    <Flame className="text-[#2DD4BF] mb-1" size={28} />
                    <span className="text-3xl font-black text-white">{aiResponse.tahmini_yakilan_kalori}</span>
                    <span className="text-gray-400 text-xs uppercase tracking-widest font-bold">KCAL YAKIMI</span>
                  </div>
                </div>

                {/* Isınma */}
                {aiResponse.isinma && aiResponse.isinma.length > 0 && (
                  <div>
                    <h3 className="text-lg font-bold text-[#2DD4BF] mb-4 flex items-center gap-2 border-b border-white/10 pb-2">
                      <Timer size={18} /> Isınma Egzersizleri
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {aiResponse.isinma.map((item, idx) => (
                        <div key={idx} className="bg-[#0B0D17] border border-white/5 p-4 rounded-xl flex items-center justify-between hover:border-white/20 transition-colors group">
                          <div>
                            <h4 className="text-white font-bold text-[15px] mb-1">{item.hareket}</h4>
                            <span className="text-gray-400 text-sm bg-white/5 px-2 py-0.5 rounded-md">{item.sure_tekrar}</span>
                          </div>
                          <a href={item.video_linki} target="_blank" rel="noopener noreferrer" className="p-2.5 rounded-full bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all transform group-hover:scale-110" title="YouTube'da İzle">
                            <PlayCircle size={24} />
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Ana Egzersizler */}
                {aiResponse.ana_egzersizler && aiResponse.ana_egzersizler.length > 0 && (
                  <div>
                    <h3 className="text-lg font-bold text-[#2DD4BF] mb-4 flex items-center gap-2 border-b border-white/10 pb-2">
                      <Dumbbell size={18} /> Ana Egzersizler
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {aiResponse.ana_egzersizler.map((item, idx) => (
                        <div key={idx} className="bg-[#0B0D17] border border-[#2DD4BF]/10 p-5 rounded-xl flex flex-col gap-3 hover:border-[#2DD4BF]/40 hover:shadow-[0_0_20px_rgba(45,212,191,0.1)] transition-all relative overflow-hidden group">
                           <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                             <Dumbbell size={60} />
                           </div>
                           <h4 className="text-white font-bold text-[17px] relative z-10">{item.hareket}</h4>
                           <div className="flex gap-2 relative z-10">
                              <div className="bg-[#2DD4BF]/10 text-[#2DD4BF] px-3 py-1.5 rounded-lg text-sm font-semibold flex flex-col items-center flex-1">
                                <span className="text-[10px] text-gray-400 uppercase tracking-wider mb-0.5">SET</span>
                                {item.set}
                              </div>
                              <div className="bg-white/5 text-white px-3 py-1.5 rounded-lg text-sm font-semibold flex flex-col items-center flex-1">
                                <span className="text-[10px] text-gray-400 uppercase tracking-wider mb-0.5">TEKRAR</span>
                                {item.tekrar || item.sure}
                              </div>
                           </div>
                           <a href={item.video_linki} target="_blank" rel="noopener noreferrer" className="mt-2 flex items-center justify-center gap-2 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white py-2.5 rounded-xl transition-all relative z-10 font-medium text-sm">
                            <PlayCircle size={18} /> Videoyu İzle
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Soğuma */}
                {aiResponse.soguma && aiResponse.soguma.length > 0 && (
                  <div>
                    <h3 className="text-lg font-bold text-[#2DD4BF] mb-4 flex items-center gap-2 border-b border-white/10 pb-2">
                      <HeartPulse size={18} /> Soğuma ve Esneme
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {aiResponse.soguma.map((item, idx) => (
                        <div key={idx} className="bg-[#0B0D17] border border-white/5 p-4 rounded-xl flex items-center justify-between hover:border-white/20 transition-colors group">
                          <div>
                            <h4 className="text-white font-bold text-[15px] mb-1">{item.hareket}</h4>
                            <span className="text-gray-400 text-sm bg-white/5 px-2 py-0.5 rounded-md">{item.sure_tekrar}</span>
                          </div>
                          <a href={item.video_linki} target="_blank" rel="noopener noreferrer" className="p-2.5 rounded-full bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all transform group-hover:scale-110" title="YouTube'da İzle">
                            <PlayCircle size={24} />
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            ) : (
              <div className="prose prose-invert max-w-none text-gray-300 text-sm">
                <p className="text-yellow-500 mb-2 font-bold"><AlertTriangle size={16} className="inline mr-1" /> JSON formatı algılanamadı. Ham yanıt aşağıdadır:</p>
                <div className="whitespace-pre-wrap bg-[#0B0D17] p-4 rounded-xl font-mono text-xs">{rawAiResponse}</div>
              </div>
            )}
          </div>
        )}

        {/* Veri Geçmişi */}
        <div className="mt-8 bg-[#161a28] border border-white/5 rounded-2xl p-6 flex flex-col gap-6 hover:border-[#0891b2]/20 transition-all duration-300">
          <div className="flex flex-col sm:flex-row justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0891b2]/15 flex items-center justify-center">
                <List size={20} className="text-[#2DD4BF]" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Plan Geçmişi</h2>
                <p className="text-[#8F9BAC] text-sm">Önceki hedeflerinizi ve planlarınızı inceleyin.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  placeholder="Seviye ara..."
                  value={historySearch}
                  onChange={(e) => { setHistorySearch(e.target.value); setHistoryPage(1); }}
                  className="pl-9 pr-4 py-2 bg-[#0e1120] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#2DD4BF] transition-colors w-full sm:w-48"
                />
              </div>
            </div>
          </div>

          {historyLoading ? (
            <div className="flex justify-center py-10">
              <div className="w-7 h-7 border-4 border-[#2DD4BF]/30 border-t-[#2DD4BF] rounded-full animate-spin" />
            </div>
          ) : (() => {
            const filtered = history.filter(h => (h.level || '').toLowerCase().includes(historySearch.toLowerCase()));
            const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
            const current = filtered.slice((historyPage - 1) * ITEMS_PER_PAGE, historyPage * ITEMS_PER_PAGE);
            
            return (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-gray-400">
                    <thead className="text-xs uppercase bg-[#0e1120] text-gray-500 border-b border-white/5">
                      <tr>
                        <th className="px-4 py-3 rounded-tl-lg">Tarih</th>
                        <th className="px-4 py-3">Hedef Kalori</th>
                        <th className="px-4 py-3">Seviye</th>
                        <th className="px-4 py-3">Süre</th>
                        <th className="px-4 py-3">Sakatlık</th>
                        <th className="px-4 py-3 text-right rounded-tr-lg">İşlem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {current.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="text-center py-10 text-gray-500">Henüz kaydedilmiş plan bulunmuyor.</td>
                        </tr>
                      ) : current.map((h) => (
                        <tr 
                          key={h.id} 
                          className={`border-b border-white/5 transition-colors ${
                            selectedRecord?.id === h.id ? 'bg-[#0891b2]/10 border-l-2 border-l-[#2DD4BF]' : 'hover:bg-white/5'
                          }`}
                        >
                          <td 
                            className="px-4 py-3 font-medium text-white cursor-pointer group"
                            onClick={() => handleLoadRecord(h)}
                            title="Forma Yükle"
                          >
                            <div className="flex items-center gap-2">
                              <span className={selectedRecord?.id === h.id ? 'text-[#2DD4BF]' : ''}>
                                {new Date(h.created_at).toLocaleDateString('tr-TR')}
                              </span>
                              <ClipboardList size={14} className={`transition-opacity ${selectedRecord?.id === h.id ? 'text-[#2DD4BF] opacity-100' : 'text-gray-600 opacity-0 group-hover:opacity-100'}`} />
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[#2DD4BF] font-semibold">{h.target_calorie} kcal</td>
                          <td className="px-4 py-3 capitalize">{h.level}</td>
                          <td className="px-4 py-3">{h.duration ? `${h.duration} Dk` : '-'}</td>
                          <td className="px-4 py-3">{h.injuries}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => handleDeleteHistory(h.id)}
                              className="text-gray-500 hover:text-red-500 transition-colors p-1"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center justify-between border-t border-white/5 pt-4">
                    <span className="text-xs text-gray-500">Sayfa {historyPage} / {totalPages}</span>
                    <div className="flex gap-2">
                      <button disabled={historyPage === 1} onClick={() => setHistoryPage(p => p - 1)} className="p-1.5 rounded-lg bg-[#0e1120] border border-white/5 hover:bg-white/10 disabled:opacity-30 transition-colors text-white"><ChevronLeft size={16} /></button>
                      <button disabled={historyPage === totalPages} onClick={() => setHistoryPage(p => p + 1)} className="p-1.5 rounded-lg bg-[#0e1120] border border-white/5 hover:bg-white/10 disabled:opacity-30 transition-colors text-white"><ChevronRight size={16} /></button>
                    </div>
                  </div>
                )}
              </>
            )
          })()}
        </div>
        
      </main>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default EgzersizRehberimPage;
