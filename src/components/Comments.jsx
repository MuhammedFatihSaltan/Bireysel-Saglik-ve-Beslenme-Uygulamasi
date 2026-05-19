import React, { useState, useEffect } from 'react';
import { Quote, Sparkles, Edit2, User, Star, RefreshCw, X } from 'lucide-react';
import { supabase } from '../supabaseClient';

const Comments = ({ user, userProfile }) => {
  // Comment states
  const [showCommentModal, setShowCommentModal] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [rating, setRating] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [comments, setComments] = useState([]);
  const [editingCommentId, setEditingCommentId] = useState(null);

  const fetchComments = async () => {
    const { data, error } = await supabase
      .from('health_life_comments')
      .select('id, user_id, username, avatar_url, content, rating, age, gender, created_at')
      .order('created_at', { ascending: false });
    
    if (!error && data) {
      setComments(data);
    } else if (error) {
      console.error("Yorumlar yüklenirken hata oluştu:", error);
    }
  };

  useEffect(() => {
    fetchComments();

    // Realtime subscription for comments
    const commentsChannel = supabase
      .channel('health_life_comments_realtime')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'health_life_comments' 
      }, () => {
        fetchComments();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(commentsChannel);
    };
  }, []);

  const handleCloseModal = () => {
    setShowCommentModal(false);
    setEditingCommentId(null);
    setCommentText('');
    setRating(0);
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText || rating === 0) {
      alert('Lütfen hem yorum alanını doldurun hem de en az bir yıldız verin.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) throw new Error('Oturum bulunamadı.');

      const commentData = {
        user_id: currentUser.id,
        username: currentUser?.user_metadata?.username || 'Anonim',
        avatar_url: currentUser?.user_metadata?.avatar_url,
        content: commentText,
        rating: rating,
        age: userProfile?.age || null,
        gender: userProfile?.gender || null,
        created_at: new Date().toISOString()
      };

      if (editingCommentId) {
        const { error } = await supabase
          .from('health_life_comments')
          .update({
            content: commentText,
            rating: rating,
            updated_at: new Date().toISOString()
          })
          .eq('id', editingCommentId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('health_life_comments')
          .insert([commentData]);
        if (error) throw error;
      }

      await fetchComments();
      handleCloseModal();
      alert(editingCommentId ? 'Yorumunuz güncellendi!' : 'Yorumunuz başarıyla eklendi!');
    } catch (error) {
      console.error('Comment submission error:', error.message);
      alert('Hata: ' + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <section id="yorumlar" className="flex justify-center px-6 pb-32 relative">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[800px] h-[400px] bg-[#2DD4BF]/5 blur-[120px] pointer-events-none rounded-full" />
        <div className="max-w-[1100px] w-full relative z-10">
          <div className="text-left mb-14">
            <h2 className="text-3xl lg:text-4xl font-black text-white mb-5 tracking-tight">
              Kullanıcı <span className="bg-gradient-to-r from-[#2DD4BF] to-[#34d399] bg-clip-text text-transparent">Yorumları</span>
            </h2>
            <p className="text-[#8F9BAC] text-base lg:text-lg max-w-2xl leading-relaxed">
              Health & Life'ı sizinle birlikte geliştiriyoruz. Deneyimlerinizi paylaşarak topluluğumuza ilham verin.
            </p>
          </div>
          <div className="w-full bg-[#161a28]/60 backdrop-blur-xl border border-white/5 rounded-[2rem] p-8 lg:p-14 shadow-[0_0_50px_rgba(0,0,0,0.3)]">
            {comments.length === 0 ? (
              <div className="flex flex-col items-center text-center py-6">
                <div className="relative w-28 h-28 mb-8 flex items-center justify-center">
                  <div className="absolute inset-0 bg-gradient-to-tr from-[#0D9488]/20 to-[#2DD4BF]/20 rounded-full blur-xl" />
                  <div className="relative w-full h-full rounded-full border border-[#2DD4BF]/20 bg-[#161a28] flex items-center justify-center">
                    <Quote size={40} className="text-[#2DD4BF] opacity-80" />
                  </div>
                </div>
                <h3 className="text-2xl lg:text-3xl font-bold text-white mb-4">İlk Yorumu Sen Yap!</h3>
                <button onClick={() => setShowCommentModal(true)} className="px-8 py-4 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#2DD4BF] text-black font-bold shadow-lg hover:-translate-y-1 transition-all">
                  <Sparkles size={18} className="inline mr-2" /> Hemen Yorum Bırak
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full mb-12">
                  {comments.map((c, i) => (
                    <div key={c.id || i} className="group relative bg-[#0e1120]/80 border border-white/5 p-7 rounded-3xl flex flex-col gap-5 hover:border-[#2DD4BF]/30 transition-all">
                      {user && c.user_id === user.id && (
                        <button onClick={() => { setEditingCommentId(c.id); setCommentText(c.content); setRating(c.rating); setShowCommentModal(true); }} className="absolute bottom-4 right-4 p-2 rounded-full bg-[#161a28] border border-white/5 hover:bg-[#2DD4BF]/20 text-gray-400 hover:text-[#2DD4BF] transition-all">
                          <Edit2 size={16} />
                        </button>
                      )}
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-[#2DD4BF]/20 bg-[#161a28]">
                          {c.avatar_url ? <img src={c.avatar_url} alt="" className="w-full h-full object-cover" /> : <User className="text-gray-500 w-full h-full p-2.5" />}
                        </div>
                        <div>
                          <span className="text-white text-[15px] font-bold block">{c.username || 'Anonim'}</span>
                          <div className="flex gap-1">
                            {[...Array(5)].map((_, idx) => <Star key={idx} size={12} fill={idx < c.rating ? "#2DD4BF" : "none"} className={idx < c.rating ? "text-[#2DD4BF]" : "text-gray-600"} />)}
                          </div>
                        </div>
                      </div>
                      <p className="text-gray-300 text-[14px]">"{c.content}"</p>
                      <div className="mt-auto pt-4 border-t border-white/5 flex gap-3 text-[10px] text-[#8F9BAC] font-bold">
                        <span>{c.age ? `${c.age} YAŞ` : 'YAŞ YOK'}</span> • <span>{c.gender || 'CİNSİYET YOK'}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <button onClick={() => setShowCommentModal(true)} className="flex items-center gap-3 px-8 py-4 rounded-xl bg-white/5 border border-white/10 text-white font-bold hover:bg-white/10 transition-all">
                  <Sparkles size={18} className="text-[#2DD4BF]" /> Yeni Yorum Ekle
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {showCommentModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-md" onClick={handleCloseModal} />
          <div className="relative w-full max-w-lg bg-[#161a28] border border-white/10 rounded-3xl overflow-hidden">
            <div className="p-8 pb-6 border-b border-white/5 flex items-start gap-6">
              <button onClick={handleCloseModal} className="absolute top-6 right-6 p-2 text-gray-500 hover:text-white"><X size={20} /></button>
              <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#2DD4BF]/30">
                {user?.user_metadata?.avatar_url ? <img src={user.user_metadata.avatar_url} alt="Profile" className="w-full h-full object-cover" /> : <User className="text-gray-500 w-full h-full p-4" />}
              </div>
              <div className="flex flex-col gap-1 pr-8">
                <h3 className="text-white text-xl font-bold">{user?.user_metadata?.username || 'Kullanıcı'}</h3>
                <div className="flex gap-2 mt-1.5 text-[10px] text-gray-400 font-bold uppercase">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/5">{userProfile?.age ? `${userProfile.age} Yaş` : 'Yaş Yok'}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/5">{userProfile?.gender || 'Cinsiyet Yok'}</span>
                </div>
              </div>
            </div>
            <form onSubmit={handleAddComment} className="p-8 flex flex-col gap-6">
              <div className="flex flex-col gap-3 items-center">
                <span className="text-[#8F9BAC] text-[13px] font-bold uppercase">Değerlendirme</span>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button key={star} type="button" onClick={() => setRating(star)} className="hover:scale-125 transition-transform">
                      <Star size={32} fill={rating >= star ? "#2DD4BF" : "none"} className={rating >= star ? "text-[#2DD4BF]" : "text-gray-600"} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-[#8F9BAC] text-[13px] font-bold uppercase">{editingCommentId ? 'Güncelle' : 'Görüşünüz'}</label>
                <textarea value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Düşüncelerinizi buraya yazabilirsiniz..." className="w-full h-32 bg-[#0B0D17] border border-white/10 rounded-2xl p-4 text-white text-[15px] resize-none" />
              </div>
              <div className="flex gap-4">
                <button type="button" onClick={handleCloseModal} className="flex-1 py-4 rounded-2xl bg-white/5 text-gray-300 font-bold">Vazgeç</button>
                <button type="submit" disabled={isSubmitting} className="flex-1 py-4 rounded-2xl bg-[#2DD4BF] text-black font-extrabold shadow-lg disabled:opacity-50 flex items-center justify-center gap-2">
                  {isSubmitting ? <RefreshCw size={18} className="animate-spin" /> : <><Sparkles size={18} />{editingCommentId ? 'Güncelle' : 'Yorum Ekle'}</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default Comments;
