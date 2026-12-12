// ==========================================
// 1. تسجيل الدخول وإنشاء حساب الطالب (login.html)
// ==========================================
const loginForm = document.getElementById('studentLoginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const phone = document.getElementById('loginPhone').value.trim();
        const password = document.getElementById('loginPassword').value;
        const msg = document.getElementById('authMsg');
        msg.textContent = '⏳ جاري تسجيل الدخول...';

        const { data: student, error } = await supabaseClient
            .from('students')
            .select('*')
            .eq('phone', phone)
            .eq('password', password)
            .single();

        if (error || !student) {
            msg.style.color = 'var(--danger)';
            msg.textContent = '❌ رقم الهاتف أو كلمة المرور غير صحيحة!';
        } else {
            localStorage.setItem('amr_student', JSON.stringify(student));
            window.location.href = 'dashboard.html';
        }
    });
}

const registerForm = document.getElementById('studentRegisterForm');
if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const full_name = document.getElementById('regName').value.trim();
        const phone = document.getElementById('regPhone').value.trim();
        const parent_phone = document.getElementById('regParentPhone').value.trim();
        const grade_id = parseInt(document.getElementById('regGrade').value);
        const password = document.getElementById('regPassword').value;
        const msg = document.getElementById('authMsg');

        msg.textContent = '⏳ جاري إنشاء الحساب...';

        const { data, error } = await supabaseClient
            .from('students')
            .insert([{ full_name, phone, parent_phone, grade_id, password, is_active: false }])
            .select()
            .single();

        if (error) {
            msg.style.color = 'var(--danger)';
            msg.textContent = '❌ هذا الرقم مسجل بالفعل أو حدث خطأ: ' + error.message;
        } else {
            localStorage.setItem('amr_student', JSON.stringify(data));
            window.location.href = 'dashboard.html';
        }
    });
}

function getLoggedStudent() {
    const raw = localStorage.getItem('amr_student');
    if (!raw) {
        window.location.href = 'login.html';
        return null;
    }
    return JSON.parse(raw);
}

function logoutStudent() {
    localStorage.removeItem('amr_student');
    window.location.href = 'index.html';
}

// ==========================================
// 2. لوحة الطالب وتفعيل الكود (dashboard.html)
// ==========================================
async function initStudentDashboard() {
    const localStudent = getLoggedStudent();
    if (!localStudent) return;

    // جلب أحدث حالة للطالب من قاعدة البيانات
    const { data: student } = await supabaseClient
        .from('students')
        .select('*')
        .eq('id', localStudent.id)
        .single();

    if (!student) return logoutStudent();
    localStorage.setItem('amr_student', JSON.stringify(student));

    document.getElementById('studentNameNav').textContent = `أهلاً، ${student.full_name}`;
    document.getElementById('studentGradeBadge').textContent = GRADES_MAP[student.grade_id];

    if (!student.is_active) {
        document.getElementById('activationBox').style.display = 'block';
        document.getElementById('studentContent').style.display = 'none';
    } else {
        document.getElementById('activationBox').style.display = 'none';
        document.getElementById('studentContent').style.display = 'block';
        loadStudentCoursesAndExams(student.grade_id);
    }
}

async function activateStudentCode() {
    const student = getLoggedStudent();
    const codeInput = document.getElementById('activationCodeInput').value.trim().toUpperCase();
    const msg = document.getElementById('activationMsg');

    if (!codeInput) return;
    msg.style.color = 'var(--accent)';
    msg.textContent = '⏳ جاري التحقق من الكود...';

    const { data: codeRecord, error } = await supabaseClient
        .from('access_codes')
        .select('*')
        .eq('code', codeInput)
        .eq('is_used', false)
        .single();

    if (error || !codeRecord) {
        msg.style.color = 'var(--danger)';
        msg.textContent = '❌ الكود غير صحيح أو تم استخدامه من قبل!';
        return;
    }

    if (codeRecord.grade_id !== student.grade_id) {
        msg.style.color = 'var(--danger)';
        msg.textContent = `❌ هذا الكود مخصص لـ (${GRADES_MAP[codeRecord.grade_id]}) وليس لصفك!`;
        return;
    }

    // تفعيل الطالب وحرق الكود
    await supabaseClient.from('access_codes').update({ is_used: true, used_by_student: student.id }).eq('id', codeRecord.id);
    await supabaseClient.from('students').update({ is_active: true }).eq('id', student.id);

    msg.style.color = 'var(--success)';
    msg.textContent = '🎉 تم تفعيل حسابك بنجاح! جاري فتح المحتوى...';
    setTimeout(() => initStudentDashboard(), 1200);
}
async function loadStudentCoursesAndExams(gradeId) {
    // 1. جلب الكورسات وحصصها
    const { data: courses } = await supabaseClient
        .from('courses')
        .select('*, lessons(*)')
        .eq('grade_id', gradeId)
        .order('created_at', { ascending: true });

    const coursesGrid = document.getElementById('coursesGrid');
    coursesGrid.innerHTML = '';

    if (!courses || courses.length === 0) {
        coursesGrid.innerHTML = '<p style="color:var(--text-muted);">لا توجد كورسات مضافة لهذا الصف حالياً.</p>';
    } else {
        courses.forEach(course => {
            let lessonsHtml = '';
            if (course.lessons && course.lessons.length > 0) {
                course.lessons.forEach(lesson => {
                    lessonsHtml += `
                        <a href="lesson.html?id=${lesson.id}" style="display:block; padding:10px; background:rgba(0,210,255,0.08); border-radius:8px; margin-top:8px; color:#fff; text-decoration:none; border:1px solid rgba(0,210,255,0.2);">
                            ▶️ ${lesson.title}
                        </a>`;
                });
            } else {
                lessonsHtml = '<p style="font-size:0.85rem; color:var(--text-muted); margin-top:10px;">قريباً سيتم رفع الحصص...</p>';
            }

            const coverImg = course.cover_url || 'https://unsplash.com';
            coursesGrid.innerHTML += `
                <div class="card">
                    <img src="${coverImg}" alt="${course.title}" style="width:100%; height:160px; object-fit:cover; border-radius:10px; margin-bottom:15px;">
                    <h3 style="color:var(--primary); margin-bottom:8px;">${course.title}</h3>
                    <p style="color:var(--text-muted); font-size:0.9rem; margin-bottom:15px;">${course.description || ''}</p>
                    <div>${lessonsHtml}</div>
                </div>`;
        });
    }

    // 2. جلب الامتحانات الشاملة للصف
    const { data: exams } = await supabaseClient
        .from('exams')
        .select('*')
        .eq('grade_id', gradeId)
        .order('created_at', { ascending: false });

    const examsGrid = document.getElementById('examsGrid');
    examsGrid.innerHTML = '';

    if (!exams || exams.length === 0) {
        examsGrid.innerHTML = '<p style="color:var(--text-muted);">لا توجد امتحانات متاحة حالياً.</p>';
    } else {
        exams.forEach(ex => {
            const timeLabel = ex.duration_minutes > 0 ? `⏱️ المدة: ${ex.duration_minutes} دقيقة` : '⏳ الوقت: مفتوح (∞)';
            examsGrid.innerHTML += `
                <div class="card">
                    <h3 style="color:var(--accent); margin-bottom:10px;">📝 ${ex.title}</h3>
                    <p style="color:var(--text-muted); margin-bottom:20px;">${timeLabel}</p>
                    <a href="exam.html?id=${ex.id}" class="btn btn-primary" style="width:100%;">ابدأ الامتحان الآن</a>
                </div>`;
        });
    }
}
// ==========================================
// 3. صفحة الحصة والفيديو (lesson.html)
// ==========================================
async function initLessonPage() {
    const student = getLoggedStudent();
    if (!student || !student.is_active) return window.location.href = 'dashboard.html';

    const params = new URLSearchParams(window.location.search);
    const lessonId = params.get('id');
    if (!lessonId) return window.location.href = 'dashboard.html';

    const { data: lesson } = await supabaseClient.from('lessons').select('*').eq('id', lessonId).single();
    if (!lesson) return alert('الحصة غير موجودة!');

    document.getElementById('lessonPageTitle').textContent = lesson.title;

    // تشغيل فيديو YouTube أو رابط مباشر
    const videoContainer = document.getElementById('videoContainer');
    let embedUrl = lesson.video_url;
    if (embedUrl.includes('https://youtube.com')) {
        const videoId = embedUrl.split('v=')[1].split('&')[0];
        embedUrl = `https://youtube.com{videoId}?rel=0`;
    } else if (embedUrl.includes('youtu.be/')) {
        const videoId = embedUrl.split('youtu.be/')[1].split('?')[0];
        embedUrl = `https://youtube.com{videoId}?rel=0`;
    }

    videoContainer.innerHTML = `<iframe src="${embedUrl}" style="position:absolute; top:0; left:0; width:100%; height:100%; border:none;" allowfullscreen></iframe>`;

    if (lesson.pdf_url) {
        const pdfBtn = document.getElementById('pdfDownloadBtn');
        pdfBtn.href = lesson.pdf_url;
        pdfBtn.style.display = 'inline-flex';
    }

    // التحقق من وجود امتحان مربوط بالحصة
    const { data: exam } = await supabaseClient.from('exams').select('id').eq('lesson_id', lesson.id).maybeSingle();
    if (exam) {
        const examBtn = document.getElementById('lessonExamBtn');
        examBtn.href = `exam.html?id=${exam.id}`;
        examBtn.style.display = 'inline-flex';
    }
}

// ==========================================
// 4. صفحة الامتحان الذكي والرسومات (exam.html)
// ==========================================
let currentExamQuestions = [];
let examTimerInterval = null;

async function initExamPage() {
    const student = getLoggedStudent();
    if (!student || !student.is_active) return window.location.href = 'dashboard.html';

    const params = new URLSearchParams(window.location.search);
    const examId = params.get('id');
    if (!examId) return window.location.href = 'dashboard.html';

    const { data: exam } = await supabaseClient.from('exams').select('*').eq('id', examId).single();
    const { data: questions } = await supabaseClient.from('questions').select('*').eq('exam_id', examId);

    if (!exam || !questions || questions.length === 0) {
        alert('لا توجد أسئلة في هذا الامتحان بعد!');
        return window.location.href = 'dashboard.html';
    }

    currentExamQuestions = questions;
    document.getElementById('examTitleDisplay').textContent = exam.title;
    document.getElementById('questionsCountDisplay').textContent = `عدد الأسئلة: ${questions.length} سؤال`;

    // ضبط التايمر (لو 0 يبقى مفتوح)
    const timerEl = document.getElementById('timerDisplay');
    if (!exam.duration_minutes || exam.duration_minutes === 0) {
        timerEl.textContent = '⏳ الوقت: مفتوح (∞)';
    } else {
        let secondsLeft = exam.duration_minutes * 60;
        updateTimerUI(secondsLeft, timerEl);
        examTimerInterval = setInterval(() => {
            secondsLeft--;
            updateTimerUI(secondsLeft, timerEl);
            if (secondsLeft <= 0) {
                clearInterval(examTimerInterval);
                alert('⏰ انتهى وقت الامتحان! سيتم تسليم إجاباتك تلقائياً.');
                submitExamAnswers(student.id, examId);
            }
        }, 1000);
    }
    // عرض الأسئلة والرسومات الكيميائية (SVG)
    const container = document.getElementById('questionsContainer');
    container.innerHTML = '';

    questions.forEach((q, index) => {
        const svgHtml = (q.svg_drawing && q.svg_drawing !== 'null') 
            ? `<div class="svg-container">${q.svg_drawing}</div>` 
            : '';

        container.innerHTML += `
            <div class="question-card" id="qcard-${q.id}">
                <h3 style="margin-bottom:15px; line-height:1.6;">
                    <span style="color:var(--primary);">س${index + 1}:</span> ${q.question_text}
                </h3>
                ${svgHtml}
                <div style="margin-top:15px;">
                    <label class="option-label"><input type="radio" name="q_${q.id}" value="A"> <span>أ) ${q.option_a}</span></label>
                    <label class="option-label"><input type="radio" name="q_${q.id}" value="B"> <span>ب) ${q.option_b}</span></label>
                    <label class="option-label"><input type="radio" name="q_${q.id}" value="C"> <span>ج) ${q.option_c}</span></label>
                    <label class="option-label"><input type="radio" name="q_${q.id}" value="D"> <span>د) ${q.option_d}</span></label>
                </div>
                <div id="feedback-${q.id}" style="display:none;"></div>
            </div>`;
    });

    document.getElementById('examQuestionsForm').addEventListener('submit', (e) => {
        e.preventDefault();
        submitExamAnswers(student.id, examId);
    });
}

function updateTimerUI(seconds, el) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    el.textContent = `⏱️ ${mins}:${secs < 10 ? '0' : ''}${secs}`;
    if (seconds <= 60) el.style.color = 'var(--danger)';
}

async function submitExamAnswers(studentId, examId) {
    if (examTimerInterval) clearInterval(examTimerInterval);
    document.getElementById('submitExamBtn').style.display = 'none';

    let score = 0;
    const wrongDetails = [];

    currentExamQuestions.forEach(q => {
        const selected = document.querySelector(`input[name="q_${q.id}"]:checked`);
        const studentAns = selected ? selected.value : null;
        const card = document.getElementById(`qcard-${q.id}`);
        const feedbackBox = document.getElementById(`feedback-${q.id}`);

        if (studentAns === q.correct_option) {
            score++;
            card.style.borderColor = 'var(--success)';
            feedbackBox.style.display = 'block';
            feedbackBox.innerHTML = `<p style="color:var(--success); font-weight:bold; margin-top:10px;">✅ إجابة صحيحة! أحسنت.</p>`;
        } else {
            card.style.borderColor = 'var(--danger)';
            wrongDetails.push({ question: q.question_text, studentAns, correct: q.correct_option });
            feedbackBox.style.display = 'block';
            feedbackBox.innerHTML = `
                <div class="ai-explanation-box">
                    <p style="color:var(--danger); font-weight:bold; margin-bottom:8px;">
                        ❌ إجابتك غير صحيحة (الإجابة الصحيحة هي: ${q.correct_option})
                    </p>
                    <p><strong>🤖 شرح المعلم الذكي:</strong> ${q.ai_explanation || 'راجع القوانين والمعادلات الخاصة بهذا الجزء.'}</p>
                </div>`;
        }
    });

    // حفظ النتيجة في قاعدة البيانات لإرسالها للأدمن لحظياً
    await supabaseClient.from('exam_results').insert([{
        student_id: studentId,
        exam_id: examId,
        score: score,
        total_questions: currentExamQuestions.length,
        wrong_details: wrongDetails
    }]);

    document.getElementById('finalScoreText').textContent = `نتيجتك: ${score} من ${currentExamQuestions.length}`;
    document.getElementById('examResultBanner').style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
