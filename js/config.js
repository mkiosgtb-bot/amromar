// اعدادات الربط بقاعدة البيانات Supabase والذكاء الاصطناعي Gemini
const SUPABASE_URL = 'https://pxrwdwtbomiglfwrfgwi.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_705_hQPjTlnEz_C8m6t0IA_qJVQpWqQ';
const GEMINI_API_KEY = ''; // سيتم جلبه بأمان من Supabase للأدمن فقط


// تهيئة الاتصال بـ Supabase
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// أسماء الصفوف الدراسية للعرض السريع
const GRADES_MAP = {
    1: 'الصف الأول الثانوي',
    2: 'الصف الثاني الثانوي - بكالوريا',
    3: 'الصف الثالث الثانوي - بكالوريا',
    4: 'الصف الثالث الثانوي - عام'
};
