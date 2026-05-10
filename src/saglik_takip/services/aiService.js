
const API_KEY = import.meta.env.VITE_GROQ_API_KEY || localStorage.getItem('hl_groq_api_key') || '';

export const aiService = {
  getRecommendation: async (metrics) => {
    if (!API_KEY) {
      throw new Error("Groq API anahtarı bulunamadı. Lütfen .env dosyasını yapılandırın veya API anahtarınızı tanımlayın.");
    }

    try {
      const prompt = `
 Sen profesyonel bir sağlık ve yaşam koçusun. Kullanıcının son sağlık verilerini inceleyerek, ona kişiselleştirilmiş, motive edici ve aksiyona dönüştürülebilir tavsiyeler ver.

Kullanıcının Verileri:
${JSON.stringify(metrics, null, 2)}

Özellikle Kullanıcının Yaş ve Cinsiyet bilgilerini göz önünde bulundurarak, Tansiyon (Blood Pressure) ve diğer metrikleri şu genel sağlık standartlarına göre analiz et:
- Normal: Büyük < 120 ve Küçük < 80 mmHg
- Prehipertansiyon: Büyük 120-139 veya Küçük 80-89 mmHg
- Evre 1 Hipertansiyon: Büyük 140-159 veya Küçük 90-99 mmHg
- Evre 2 Hipertansiyon: Büyük >= 160 veya Küçük >= 100 mmHg
- Hipotansiyon (Düşük Tansiyon): Büyük < 90 veya Küçük < 60 mmHg

Lütfen şu formatta yanıt ver (Markdown kullanarak):
1. **Kişisel Profil Özeti:** Kullanıcının yaşı, cinsiyeti ve genel fiziksel durumunun kısa değerlendirmesi.
2. **Tansiyon Analizi:** Kan basıncı değerlerinin yaş ve cinsiyet faktörleri de dikkate alınarak hangi kategoride olduğunu ve ne anlama geldiğini belirt.
3. **Dikkat Çeken Noktalar:** Olumlu veya riskli olabilecek diğer metrikler.
4. **Kişiselleştirilmiş Tavsiyeler:** (Örn: "Yaşınıza uygun egzersizler yapın", "Cinsiyetinize özel beslenme önerileri").
5. **Faydalı Kaynaklar:** Önerdiğin tavsiyelerle ilgili Dünya Sağlık Örgütü (WHO) vb. kaynaklara yönlendirmeler.

Cevabın destekleyici ve teşvik edici bir tonda olmalı. Tıbbi tavsiye olmadığını, sadece genel sağlık prensipleri çerçevesinde bir rehberlik olduğunu da kısaca belirt.
`;

      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          messages: [
            {
              role: "system",
              content: "Sen profesyonel bir sağlık ve yaşam koçusun. Yanıtlarını her zaman Türkçe ver."
            },
            {
              role: "user",
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 2048
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error?.message || "Groq API bağlantı hatası.");
      }

      const data = await response.json();
      return data.choices[0]?.message?.content || "Tavsiye üretilemedi.";
    } catch (error) {
      console.error("AI Recommendation error:", error);
      throw error;
    }
  }
};
