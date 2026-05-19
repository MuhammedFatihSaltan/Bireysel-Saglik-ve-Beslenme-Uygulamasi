import React, { useState, useEffect } from 'react';
import { 
  ChevronLeft, ChevronRight, HeartPulse, Activity, Footprints, 
  Moon, TrendingUp, Salad, Apple, Beef, Wheat, Droplets, 
  Dumbbell, Timer, Flame, BrainCircuit, ScanLine, Sparkles, RefreshCw,
  List, Target, AlertTriangle
} from 'lucide-react';
import { supabase } from '../supabaseClient';

const Dashboard = ({ user }) => {
  const [dashDate, setDashDate] = useState(new Date());
  const [loading, setLoading] = useState(false);
  
  // Dashboard states
  const [healthData, setHealthData] = useState(null);
  const [nutritionData, setNutritionData] = useState(null);
  const [exerciseData, setExerciseData] = useState(null);
  const [calorieData, setCalorieData] = useState(null);

  const prevDay = () => {
    const newDate = new Date(dashDate);
    newDate.setDate(newDate.getDate() - 1);
    setDashDate(newDate);
  };

  const nextDay = () => {
    const newDate = new Date(dashDate);
    newDate.setDate(newDate.getDate() + 1);
    setDashDate(newDate);
  };

  const isToday = () => {
    const today = new Date();
    return dashDate.getDate() === today.getDate() &&
           dashDate.getMonth() === today.getMonth() &&
           dashDate.getFullYear() === today.getFullYear();
  };

  const formatDate = (date) => {
    return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!user) return;
      setLoading(true);

      // We need to fetch data for the selected `dashDate`.
      // We will create start and end boundaries for the date in UTC.
      const startOfDay = new Date(dashDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(dashDate);
      endOfDay.setHours(23, 59, 59, 999);
      
      const startISO = startOfDay.toISOString();
      const endISO = endOfDay.toISOString();

      try {
        // 1. Health Metrics (assuming 'created_at' or 'date' is used)
        // Trying 'created_at' first as a standard fallback if 'date' is string format
        const { data: healthRes } = await supabase
          .from('health_metrics')
          .select('*')
          .eq('user_id', user.id)
          .gte('created_at', startISO)
          .lte('created_at', endISO)
          .order('created_at', { ascending: false })
          .limit(1);

        if (healthRes && healthRes.length > 0) {
          setHealthData(healthRes[0]);
        } else {
          setHealthData(null);
        }

        // 2. Nutrition Plans
        const { data: nutritionRes } = await supabase
          .from('nutrition_plans')
          .select('*')
          .eq('user_id', user.id)
          .gte('created_at', startISO)
          .lte('created_at', endISO)
          .order('created_at', { ascending: false });

        if (nutritionRes && nutritionRes.length > 0) {
          const latest = nutritionRes[0];
          setNutritionData({
            plans: nutritionRes.length,
            goal: latest.goal,
            calorie_goal: latest.calorie_goal,
            calorie_intake: latest.calorie_intake,
            diet: latest.diet_preference,
            budget: latest.budget,
            meals: latest.meal_count
          });
        } else {
          setNutritionData(null);
        }

        // 3. Exercise Plans
        const { data: exerciseRes } = await supabase
          .from('exercise_plans')
          .select('*')
          .eq('user_id', user.id)
          .gte('created_at', startISO)
          .lte('created_at', endISO);

        if (exerciseRes && exerciseRes.length > 0) {
          const sorted = [...exerciseRes].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
          const latest = sorted[0];
          setExerciseData({ 
            plans: exerciseRes.length,
            target_calorie: latest.target_calorie,
            level: latest.level,
            duration: latest.duration,
            injuries: latest.injuries
          });
        } else {
          setExerciseData(null);
        }

        // 4. AI Kalori Analiz
        const { data: calorieRes } = await supabase
          .from('kalori_analiz_gecmisi')
          .select('*')
          .eq('user_id', user.id)
          .gte('created_at', startISO)
          .lte('created_at', endISO);

        if (calorieRes && calorieRes.length > 0) {
          const sorted = [...calorieRes].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
          const latest = sorted[0];
          setCalorieData({ 
            count: calorieRes.length, 
            total: calorieRes.reduce((acc, curr) => acc + (Number(curr.kalori) || 0), 0),
            meal: latest.ogun,
            food: latest.yiyecek_ismi,
            calories: latest.kalori,
            protein: latest.protein,
            carbs: latest.karbonhidrat,
            fat: latest.yag
          });
        } else {
          setCalorieData(null);
        }

      } catch (error) {
        console.error("Dashboard veri çekme hatası:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();

    // Realtime subscriptions for all dashboard tables
    const tables = ['health_metrics', 'nutrition_plans', 'exercise_plans', 'kalori_analiz_gecmisi'];
    const channels = tables.map(table => 
      supabase
        .channel(`${table}_realtime_web_dash`)
        .on('postgres_changes', { event: '*', schema: 'public', table }, () => {
          fetchDashboardData();
        })
        .subscribe()
    );

    return () => {
      channels.forEach(ch => supabase.removeChannel(ch));
    };
  }, [dashDate, user]);

  return (
    <section id="dashboard" className="flex justify-center px-6 pb-28">
      <div className="max-w-[1100px] w-full">

        {/* Başlık + Tarih Navigasyon */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-[#2DD4BF] text-2xl font-black tracking-[0.15em] uppercase mb-3 flex items-center gap-2">
              Dashboard {loading && <RefreshCw size={18} className="animate-spin text-[#2DD4BF]" />}
            </span>
            <p className="text-[#8F9BAC] text-sm max-w-md">
              Özellik sayfalarından eklediğiniz günlük veriler otomatik olarak buraya yansır.
            </p>
          </div>

          {/* Gün Navigasyon */}
          <div className="flex items-center gap-3 bg-[#161a28] border border-white/5 rounded-2xl px-4 py-3 self-start sm:self-auto">
            <button
              onClick={prevDay}
              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="text-white text-sm font-semibold min-w-[200px] text-center capitalize">
              {isToday() ? '📅 Bugün' : formatDate(dashDate)}
            </span>
            <button
              onClick={nextDay}
              disabled={isToday()}
              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* Kaydırmalı Kart Alanı */}
        <div className="overflow-x-auto pb-4 custom-scrollbar">
          <div className="flex gap-5 min-w-max">

            {/* ── Kart 1: Sağlık Takip ── */}
            <div className="w-72 bg-[#161a28] border border-white/5 rounded-2xl p-6 flex flex-col gap-5 shrink-0 hover:border-[#2DD4BF]/20 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#0D9488]/15 flex items-center justify-center">
                  <HeartPulse size={20} className="text-[#2DD4BF]" />
                </div>
                <div>
                  <p className="text-white font-bold text-[15px]">Sağlık Takip</p>
                  <p className="text-gray-500 text-[11px]">{formatDate(dashDate)}</p>
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Activity size={14} className="text-[#2DD4BF]" /> Kalp Atışı
                  </div>
                  <span className={healthData?.heart_rate ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {healthData?.heart_rate ? `${healthData.heart_rate} bpm` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Droplets size={14} className="text-[#2DD4BF]" /> Tansiyon
                  </div>
                  <span className={healthData?.systolic_bp && healthData?.diastolic_bp ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {healthData?.systolic_bp && healthData?.diastolic_bp ? `${healthData.systolic_bp}/${healthData.diastolic_bp} mmHg` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Footprints size={14} className="text-[#2DD4BF]" /> Adım Sayısı
                  </div>
                  <span className={healthData?.step_count ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {healthData?.step_count ? `${healthData.step_count} Adım` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Moon size={14} className="text-[#2DD4BF]" /> Uyku
                  </div>
                  <span className={healthData?.sleep_hours ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {healthData?.sleep_hours ? `${healthData.sleep_hours} Saat` : "— Veri yok"}
                  </span>
                </div>
              </div>
              <div className="mt-auto pt-3 border-t border-white/5">
                <span className="text-[11px] text-[#2DD4BF]/60 flex items-center gap-1">
                  <TrendingUp size={11} /> {healthData ? "Veriler yüklendi" : "Sağlık Takibi bölümünden veri ekleyin"}
                </span>
              </div>
            </div>

            {/* ── Kart 2: Beslenme ── */}
            <div className="w-72 bg-[#161a28] border border-white/5 rounded-2xl p-6 flex flex-col gap-5 shrink-0 hover:border-[#34d399]/20 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#0D9488]/15 flex items-center justify-center">
                  <Salad size={20} className="text-[#34d399]" />
                </div>
                <div>
                  <p className="text-white font-bold text-[15px]">Beslenme Planlama</p>
                  <p className="text-gray-500 text-[11px]">{formatDate(dashDate)}</p>
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <List size={14} className="text-[#34d399]" /> Plan Sayısı
                  </div>
                  <span className={nutritionData ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {nutritionData ? `${nutritionData.plans} Plan` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Target size={14} className="text-[#34d399]" /> Hedef
                  </div>
                  <span className={nutritionData?.goal ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {nutritionData?.goal || "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Flame size={14} className="text-[#34d399]" /> Kalori Hedefi
                  </div>
                  <span className={nutritionData?.calorie_goal ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {nutritionData?.calorie_goal ? `${nutritionData.calorie_goal} kcal` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Apple size={14} className="text-[#34d399]" /> Alınan Kalori
                  </div>
                  <span className={nutritionData?.calorie_intake ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {nutritionData?.calorie_intake ? `${nutritionData.calorie_intake} kcal` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Salad size={14} className="text-[#34d399]" /> Diyet
                  </div>
                  <span className={nutritionData?.diet ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {nutritionData?.diet || "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Beef size={14} className="text-[#34d399]" /> Bütçe
                  </div>
                  <span className={nutritionData?.budget ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {nutritionData?.budget || "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Wheat size={14} className="text-[#34d399]" /> Öğün
                  </div>
                  <span className={nutritionData?.meals ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {nutritionData?.meals ? `${nutritionData.meals} Öğün` : "— Veri yok"}
                  </span>
                </div>
              </div>
              <div className="mt-auto pt-3 border-t border-white/5">
                <span className="text-[11px] text-[#34d399]/60 flex items-center gap-1">
                  <TrendingUp size={11} /> {nutritionData ? "Veriler yüklendi" : "Beslenme Planı bölümünden veri ekleyin"}
                </span>
              </div>
            </div>

            {/* ── Kart 3: Egzersiz ── */}
            <div className="w-72 bg-[#161a28] border border-white/5 rounded-2xl p-6 flex flex-col gap-5 shrink-0 hover:border-[#0891b2]/20 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#0891b2]/15 flex items-center justify-center">
                  <Dumbbell size={20} className="text-[#0891b2]" />
                </div>
                <div>
                  <p className="text-white font-bold text-[15px]">Egzersiz Rehberim</p>
                  <p className="text-gray-500 text-[11px]">{formatDate(dashDate)}</p>
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <List size={14} className="text-[#0891b2]" /> Plan Sayısı
                  </div>
                  <span className={exerciseData ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {exerciseData ? `${exerciseData.plans} Plan` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Flame size={14} className="text-[#0891b2]" /> Hedef Yakım
                  </div>
                  <span className={exerciseData?.target_calorie ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {exerciseData?.target_calorie ? `${exerciseData.target_calorie} kcal` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <TrendingUp size={14} className="text-[#0891b2]" /> Seviye
                  </div>
                  <span className={exerciseData?.level ? "text-white font-semibold text-[13px] capitalize" : "text-gray-500 text-[13px] italic"}>
                    {exerciseData?.level || "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Timer size={14} className="text-[#0891b2]" /> Süre
                  </div>
                  <span className={exerciseData?.duration ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {exerciseData?.duration ? `${exerciseData.duration} Dk` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <AlertTriangle size={14} className="text-[#0891b2]" /> Sakatlık
                  </div>
                  <span className={exerciseData?.injuries ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {exerciseData?.injuries || "— Veri yok"}
                  </span>
                </div>
              </div>
              <div className="mt-auto pt-3 border-t border-white/5">
                <span className="text-[11px] text-[#0891b2]/60 flex items-center gap-1">
                  <TrendingUp size={11} /> {exerciseData ? "Veriler yüklendi" : "Egzersiz Rehberi bölümünden veri ekleyin"}
                </span>
              </div>
            </div>

            {/* ── Kart 4: AI Kalori ── */}
            <div className="w-72 bg-[#161a28] border border-white/5 rounded-2xl p-6 flex flex-col gap-5 shrink-0 hover:border-[#7c3aed]/20 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#7c3aed]/15 flex items-center justify-center">
                  <BrainCircuit size={20} className="text-[#a78bfa]" />
                </div>
                <div>
                  <p className="text-white font-bold text-[15px]">AI Kalori Analiz</p>
                  <p className="text-gray-500 text-[11px]">{formatDate(dashDate)}</p>
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <ScanLine size={14} className="text-[#a78bfa]" /> Analiz Edilen
                  </div>
                  <span className={calorieData?.count ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {calorieData?.count ? `${calorieData.count} Öğün` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <List size={14} className="text-[#a78bfa]" /> Son Öğün
                  </div>
                  <span className={calorieData?.meal ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {calorieData?.meal || "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Apple size={14} className="text-[#a78bfa]" /> Yemek Adı
                  </div>
                  <span className={calorieData?.food ? "text-white font-semibold text-[13px] max-w-[120px] truncate text-right" : "text-gray-500 text-[13px] italic"}>
                    {calorieData?.food || "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Flame size={14} className="text-[#a78bfa]" /> Kalori
                  </div>
                  <span className={calorieData?.calories ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {calorieData?.calories ? `${calorieData.calories} kcal` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Beef size={14} className="text-[#a78bfa]" /> Protein
                  </div>
                  <span className={calorieData?.protein ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {calorieData?.protein ? `${calorieData.protein}g` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Wheat size={14} className="text-[#a78bfa]" /> Karbonhidrat
                  </div>
                  <span className={calorieData?.carbs ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {calorieData?.carbs ? `${calorieData.carbs}g` : "— Veri yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-[13px]">
                    <Droplets size={14} className="text-[#a78bfa]" /> Yağ
                  </div>
                  <span className={calorieData?.fat ? "text-white font-semibold text-[13px]" : "text-gray-500 text-[13px] italic"}>
                    {calorieData?.fat ? `${calorieData.fat}g` : "— Veri yok"}
                  </span>
                </div>
              </div>
              <div className="mt-auto pt-3 border-t border-white/5">
                <span className="text-[11px] text-[#a78bfa]/60 flex items-center gap-1">
                  <TrendingUp size={11} /> {calorieData ? "Veriler yüklendi" : "Kalori Analizi bölümünden veri ekleyin"}
                </span>
              </div>
            </div>

          </div>
        </div>

        <style>{`
          .custom-scrollbar::-webkit-scrollbar {
            height: 6px;
          }
          .custom-scrollbar::-webkit-scrollbar-track {
            background: rgba(255, 255, 255, 0.02);
            border-radius: 10px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb {
            background: rgba(45, 212, 191, 0.2);
            border-radius: 10px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background: rgba(45, 212, 191, 0.4);
          }
        `}</style>
      </div>
    </section>
  );
};

export default Dashboard;
