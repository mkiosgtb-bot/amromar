// 1. حماية لوحة التحكم: التأكد من تسجيل دخول الأدمن
window.addEventListener('DOMContentLoaded', async () => {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (!session) {
        window.location.href = 'secret-admin-login.html';
        return;
    }
    loadAllAdminData();
    setupRealtimeListeners();
});

async function logoutAdmin() {
    await supabaseClient.auth.signOut();
    window.location.href = 'secret-admin-login.html';
}

// التنقل بين التبويبات
function switchTab(tabId, btnElement) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    btnElement.classList.add('active');
}

// تحميل جميع البيانات عند فتح اللوحة
async function loadAllAdminData() {
    await loadCoursesAndLessons();
    await loadExamsList();
    await loadCodesTable();
    await loadStudentsTable();
    await loadResultsTable();
}

// 2. إدارة الكورسات والحصص
document.getElementById('addCourseForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const grade_id = parseInt(document.getElementById('courseGrade').value);
    const title = document.getElementById('courseTitle').value.trim();
    const description = document.getElementById('courseDesc').value.trim();
    const cover_url = document.getElementById('courseCover').value.trim();

    const { error } = await supabaseClient.from('courses').insert([{ grade_id, title, description, cover_url }]);
    if (error) {
        alert('❌ خطأ: ' + error.message);
    } else {
        alert('✅ تم إضافة الكورس بنجاح!');
        e.target.reset();
        loadCoursesAndLessons();
    }
});

document.getElementById('addLessonForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const course_id = document.getElementById('lessonCourseSelect').value;
    const title = document.getElementById('lessonTitle').value.trim();
    const video_url = document.getElementById('lessonVideo').value.trim();
    const pdf_url = document.getElementById('lessonPdf').value.trim();

    const { error } = await supabaseClient.from('lessons').insert([{ course_id, title, video_url, pdf_url }]);
    if (error) {
        alert('❌ خطأ: ' + error.message);
    } else {
        alert('✅ تم نشر الحصة بنجاح!');
        e.target.reset();
        loadCoursesAndLessons();
    }
});

async function loadCoursesAndLessons() {
    const { data: courses } = await supabaseClient.from('courses').select('*').order('created_at', { ascending: false });
    const courseSelect = document.getElementById('lessonCourseSelect');
    courseSelect.innerHTML = '<option value="">-- اختر الكورس --</option>';
    if (courses) {
        courses.forEach(c => {
            courseSelect.innerHTML += `<option value="${c.id}">${c.title} (${GRADES_MAP[c.grade_id]})</option>`;
        });
    }

    const { data: lessons } = await supabaseClient.from('lessons').select('*').order('created_at', { ascending: false });
    const examLessonSelect = document.getElementById('examLessonSelect');
    examLessonSelect.innerHTML = '<option value="">امتحان شامل مستقل</option>';
    if (lessons) {
        lessons.forEach(l => {
            examLessonSelect.innerHTML += `<option value="${l.id}">${l.title}</option>`;
        });
    }
}

// 3. إنشاء الامتحانات وإضافة الأسئلة اليدوية
document.getElementById('addExamForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const grade_id = parseInt(document.getElementById('examGrade').value);
    const lesson_id = document.getElementById('examLessonSelect').value || null;
    const title = document.getElementById('examTitle').value.trim();
    const duration_minutes = parseInt(document.getElementById('examDuration').value) || 0;

    const { error } = await supabaseClient.from('exams').insert([{ grade_id, lesson_id, title, duration_minutes }]);
    if (error) {
        alert('❌ خطأ: ' + error.message);
    } else {
        alert('✅ تم إنشاء الامتحان بنجاح!');
        e.target.reset();
        loadExamsList();
    }
});

async function loadExamsList() {
    const { data: exams } = await supabaseClient.from('exams').select('*').order('created_at', { ascending: false });
    const aiSelect = document.getElementById('aiExamSelect');
    const manualSelect = document.getElementById('manualExamSelect');
    aiSelect.innerHTML = '<option value="">-- اختر الامتحان --</option>';
    manualSelect.innerHTML = '<option value="">-- اختر الامتحان --</option>';

    if (exams) {
        exams.forEach(ex => {
            const opt = `<option value="${ex.id}">${ex.title} (${GRADES_MAP[ex.grade_id]})</option>`;
            aiSelect.innerHTML += opt;
            manualSelect.innerHTML += opt;
        });
    }
}

document.getElementById('manualQuestionForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        exam_id: document.getElementById('manualExamSelect').value,
        question_text: document.getElementById('qText').value.trim(),
        option_a: document.getElementById('optA').value.trim(),
        option_b: document.getElementById('optB').value.trim(),
        option_c: document.getElementById('optC').value.trim(),
        option_d: document.getElementById('optD').value.trim(),
        correct_option: document.getElementById('correctOpt').value,
        ai_explanation: document.getElementById('qExplanation').value.trim()
    };

    const { error } = await supabaseClient.from('questions').insert([payload]);
    if (error) {
        alert('❌ خطأ: ' + error.message);
    } else {
        alert('✅ تم إضافة السؤال بنجاح!');
        e.target.reset();
    }
});
// 4. استخراج الأسئلة ورسم الأشكال الكيميائية بالذكاء الاصطناعي (Gemini AI)
async function processPageWithAI() {
    const examId = document.getElementById('aiExamSelect').value;
    const fileInput = document.getElementById('pageImageInput');
    const statusEl = document.getElementById('aiStatus');
    const btn = document.getElementById('extractAiBtn');

    if (!examId) return alert('⚠️ اختر الامتحان أولاً!');
    if (!fileInput.files || fileInput.files.length === 0) return alert('⚠️ اختر صورة الصفحة أولاً!');

    btn.disabled = true;
    statusEl.textContent = '⏳ جاري قراءة الصفحة وتحليل المعادلات ورسم الأشكال بالذكاء الاصطناعي...';

    try {
        // 1. جلب مفتاح Gemini بأمان من قاعدة بيانات Supabase
        const { data: secretData, error: secretError } = await supabaseClient
            .from('app_secrets')
            .select('key_value')
            .eq('key_name', 'GEMINI_KEY')
            .single();

        if (secretError || !secretData) {
            throw new Error('تعذر جلب مفتاح الذكاء الاصطناعي من قاعدة البيانات!');
        }

        const apiKey = secretData.key_value;
        const baseUrl = "https://googleapis.com";
        const modelPath = "/v1beta/models/gemini-2.5-flash:generateContent?key=";
        const apiUrl = baseUrl + modelPath + apiKey;

        // 2. تجهيز الصورة والأمر البرمجي
        const file = fileInput.files[0];
        const base64Data = await toBase64(file);

        const promptText = `أنت خبير كيمياء ومبرمج. استخرج جميع أسئلة الاختيار من متعدد الموجودة في هذه الصورة بدقة تامة.
        إذا كان أي سؤال يحتوي على رسمة توضيحية، جهاز معملي، خلية كهربية، أو رسم بياني، قم برسمه بدقة باستخدام كود SVG نظيف وواضح بخلفية شفافة وخطوط واضحة مع كتابة البيانات عليه.
        أرجع النتيجة بصيغة JSON Array فقط بدون أي نص إضافي أو علامات markdown، بحيث يحتوي كل عنصر على:
        {
          "question_text": "نص السؤال بالمعادلات",
          "svg_drawing": "كود <svg>...</svg> كامل إذا وجدت رسمة أو null إذا لم توجد",
          "option_a": "الاختيار الأول",
          "option_b": "الاختيار الثاني",
          "option_c": "الاختيار الثالث",
          "option_d": "الاختيار الرابع",
          "correct_option": "A أو B أو C أو D",
          "ai_explanation": "شرح كيميائي مبسط ووافي لسبب صحة هذه الإجابة ليظهر للطالب عند الخطأ"
        }`;

        // 3. إرسال الطلب إلى Gemini AI
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{
                    parts: [
                        { text: promptText },
                        { inline_data: { mime_type: file.type, data: base64Data } }
                    ]
                }]
            })
        });

        const result = await response.json();
        let rawText = result.candidates[0].content.parts[0].text;
        rawText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();

        const questionsArray = JSON.parse(rawText);
        const formattedQuestions = questionsArray.map(q => ({
            exam_id: examId,
            question_text: q.question_text,
            svg_drawing: q.svg_drawing || null,
            option_a: q.option_a,
            option_b: q.option_b,
            option_c: q.option_c,
            option_d: q.option_d,
            correct_option: q.correct_option.toUpperCase().trim(),
            ai_explanation: q.ai_explanation
        }));

        const { error } = await supabaseClient.from('questions').insert(formattedQuestions);
        if (error) throw error;

        statusEl.textContent = `✅ تم بنجاح! استخرجنا وحفظنا ${formattedQuestions.length} سؤال بالرسومات والشرح.`;
        fileInput.value = '';
    } catch (err) {
        console.error(err);
        statusEl.textContent = '❌ حدث خطأ أثناء المعالجة: ' + err.message;
    } finally {
        btn.disabled = false;
    }
}


function toBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = error => reject(error);
    });
}

// 5. توليد الأكواد اللانهائي
async function generateInfiniteCodes() {
    const grade_id = parseInt(document.getElementById('codeGrade').value);
    const count = parseInt(document.getElementById('codesCount').value);
    if (!count || count < 1) return alert('⚠️ أدخل عدداً صحيحاً');

    const newCodes = [];
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    for (let i = 0; i < count; i++) {
        let randomPart = '';
        for (let j = 0; j < 8; j++) {
            randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        newCodes.push({
            code: `CHEM-G${grade_id}-${randomPart}`,
            grade_id: grade_id
        });
    }

    const { error } = await supabaseClient.from('access_codes').insert(newCodes);
    if (error) {
        alert('❌ خطأ أثناء توليد الأكواد: ' + error.message);
    } else {
        alert(`✅ تم توليد ${count} كود تفعيل بنجاح!`);
        loadCodesTable();
    }
}

async function loadCodesTable() {
    const { data: codes } = await supabaseClient.from('access_codes').select('*').order('created_at', { ascending: false }).limit(100);
    const tbody = document.getElementById('codesTableBody');
    tbody.innerHTML = '';
    if (codes && codes.length > 0) {
        codes.forEach(c => {
            const statusBadge = c.is_used 
                ? '<span class="badge badge-danger">مُستخدم</span>' 
                : '<span class="badge badge-success">متاح</span>';
            tbody.innerHTML += `
                <tr>
                    <td style="font-family:monospace; font-weight:bold; color:var(--primary);">${c.code}</td>
                    <td>${GRADES_MAP[c.grade_id]}</td>
                    <td>${statusBadge}</td>
                    <td>${new Date(c.created_at).toLocaleDateString('ar-EG')}</td>
                </tr>`;
        });
    }
}

// 6. جداول الطلاب والنتائج + الاستماع اللحظي (Realtime)
async function loadStudentsTable() {
    const { data: students } = await supabaseClient.from('students').select('*').order('created_at', { ascending: false });
    const tbody = document.getElementById('studentsTableBody');
    tbody.innerHTML = '';
    if (students) {
        students.forEach(s => {
            const activeBadge = s.is_active 
                ? '<span class="badge badge-success">مُفعّل</span>' 
                : '<span class="badge badge-danger">غير مُفعّل</span>';
            tbody.innerHTML += `
                <tr>
                    <td>${s.full_name}</td>
                    <td>${s.phone}</td>
                    <td>${s.parent_phone}</td>
                    <td>${GRADES_MAP[s.grade_id]}</td>
                    <td>${activeBadge}</td>
                    <td>${new Date(s.created_at).toLocaleString('ar-EG')}</td>
                </tr>`;
        });
    }
}

async function loadResultsTable() {
    const { data: results } = await supabaseClient
        .from('exam_results')
        .select('*, students(full_name, phone), exams(title)')
        .order('submitted_at', { ascending: false });
    
    const tbody = document.getElementById('resultsTableBody');
    tbody.innerHTML = '';
    if (results) {
        results.forEach(r => {
            tbody.innerHTML += `
                <tr>
                    <td>${r.students?.full_name || 'طالب'}</td>
                    <td>${r.students?.phone || '-'}</td>
                    <td>${r.exams?.title || 'امتحان'}</td>
                    <td style="font-weight:bold; color:var(--accent);">${r.score} / ${r.total_questions}</td>
                    <td>${new Date(r.submitted_at).toLocaleString('ar-EG')}</td>
                </tr>`;
        });
    }
}

// استقبال أي طالب جديد أو نتيجة امتحان لحظياً في الأدمن
function setupRealtimeListeners() {
    supabaseClient
        .channel('admin-live-updates')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'students' }, () => {
            showLiveNotification('🔔 طالب جديد سجل في المنصة الآن!');
            loadStudentsTable();
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'exam_results' }, () => {
            showLiveNotification('📊 طالب أنهى امتحاناً الآن!');
            loadResultsTable();
        })
        .subscribe();
}

function showLiveNotification(msg) {
    const badge = document.getElementById('liveAlertBadge');
    badge.textContent = msg;
    badge.style.display = 'inline-block';
    setTimeout(() => { badge.style.display = 'none'; }, 6000);
}
