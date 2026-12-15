// StudyQuest application
const $ = id => document.getElementById(id);
const points = { low: 10, medium: 20, high: 30 };
let tasks = loadTasks();
let editing = null;
let remaining = 1500;
let interval = null;
let deadline = 0;

function loadTasks() {
    try {
        const saved = JSON.parse(localStorage.getItem('studyquest-tasks') || '[]');
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

function saveTasks() {
    try {
        localStorage.setItem('studyquest-tasks', JSON.stringify(tasks));
    } catch {
        $('notice').textContent = 'Storage unavailable. Changes may not survive a refresh.';
    }
}

function today() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function isOverdue(task) {
    return !task.completed && task.dueDate < today();
}

function updateDashboard() {
    const completed = tasks.filter(task => task.completed);
    const xp = completed.reduce((sum, task) => sum + points[task.priority], 0);
    const percent = tasks.length ? Math.round(completed.length / tasks.length * 100) : 0;
    $('total').textContent = tasks.length;
    $('completed').textContent = completed.length;
    $('pending').textContent = tasks.length - completed.length;
    $('xp').textContent = `${xp} XP`;
    $('level').textContent = `Level ${Math.floor(xp / 100) + 1}`;
    $('progress').value = percent;
    $('progress-text').textContent = `${completed.length} of ${tasks.length} completed`;
    $('percent').textContent = `${percent}% complete`;
    $('next-level').textContent = `${100 - xp % 100} XP to next level`;
    renderTasks();
}

function filteredTasks() {
    const search = $('search').value.trim().toLowerCase();
    const filter = $('filter').value;
    const result = tasks.filter(task => {
        const matches = `${task.title} ${task.course}`.toLowerCase().includes(search);
        return matches && (filter === 'all' || (filter === 'completed' && task.completed) || (filter === 'pending' && !task.completed) || (filter === 'overdue' && isOverdue(task)));
    });
    return result.sort((a, b) => {
        if ($('sort').value === 'priority') return points[b.priority] - points[a.priority] || a.dueDate.localeCompare(b.dueDate);
        if ($('sort').value === 'title') return a.title.localeCompare(b.title);
        return a.dueDate.localeCompare(b.dueDate);
    });
}

function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
}

function renderTasks() {
    const list = $('tasks');
    list.replaceChildren();
    const visible = filteredTasks();
    if (!visible.length) list.append(element('li', tasks.length ? 'No matching assignments.' : 'No assignments yet. Add your first task!'));
    visible.forEach(task => {
        const row = element('li', '', task.completed ? 'task done' : 'task');
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.checked = task.completed;
        check.setAttribute('aria-label', `Complete ${task.title}`);
        check.addEventListener('change', () => {
            task.completed = check.checked;
            saveTasks();
            updateDashboard();
        });
        const info = element('div', '', 'task-info');
        info.append(element('strong', task.title), element('small', `${task.course} | Due ${task.dueDate}`));
        if (isOverdue(task)) info.append(element('span', 'Overdue', 'overdue'));
        const edit = element('button', 'Edit', 'secondary');
        edit.setAttribute('aria-label', `Edit ${task.title}`);
        edit.addEventListener('click', () => openForm(task));
        const remove = element('button', 'Delete', 'secondary');
        remove.setAttribute('aria-label', `Delete ${task.title}`);
        remove.addEventListener('click', () => {
            if (!confirm(`Delete ${task.title}?`)) return;
            tasks = tasks.filter(item => item.id !== task.id);
            if (editing === task.id) closeForm();
            saveTasks();
            updateDashboard();
        });
        row.append(check, info, element('span', task.priority, `priority ${task.priority}`), edit, remove);
        list.append(row);
    });
}

function openForm(task = null) {
    editing = task ? task.id : null;
    $('task-form').reset();
    $('form-title').textContent = task ? 'Edit assignment' : 'New assignment';
    $('title').value = task ? task.title : '';
    $('course').value = task ? task.course : '';
    $('due').value = task ? task.dueDate : today();
    $('priority').value = task ? task.priority : 'medium';
    $('task-form').hidden = false;
    $('title').focus();
}

function closeForm() {
    editing = null;
    $('task-form').hidden = true;
    $('add').focus();
}

function submitTask(event) {
    event.preventDefault();
    const title = $('title').value.trim();
    const course = $('course').value.trim();
    if (!title || !course) {
        $('notice').textContent = 'Enter an assignment and course name.';
        return;
    }
    const existing = tasks.find(task => task.id === editing);
    const data = { title, course, dueDate: $('due').value, priority: $('priority').value };
    if (existing) Object.assign(existing, data);
    else tasks.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, ...data, completed: false });
    $('notice').textContent = existing ? 'Assignment updated.' : 'Assignment added.';
    saveTasks();
    closeForm();
    updateDashboard();
}

function setTheme(dark) {
    document.body.classList.toggle('dark', dark);
    $('theme').textContent = dark ? 'Light mode' : 'Dark mode';
    try { localStorage.setItem('studyquest-theme', dark ? 'dark' : 'light'); } catch {}
}

function showTime() {
    $('clock').textContent = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
}

function tick() {
    remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    showTime();
    if (!remaining) {
        clearInterval(interval);
        interval = null;
        $('timer-status').textContent = 'Focus session complete!';
    }
}

function startTimer() {
    if (interval !== null) return;
    if (!remaining) remaining = 1500;
    deadline = Date.now() + remaining * 1000;
    interval = setInterval(tick, 250);
    $('timer-status').textContent = 'Focus session running.';
    showTime();
}

function pauseTimer() {
    if (interval === null) return;
    tick();
    if (interval === null) return;
    clearInterval(interval);
    interval = null;
    $('timer-status').textContent = 'Timer paused.';
}

function resetTimer() {
    clearInterval(interval);
    interval = null;
    remaining = 1500;
    showTime();
    $('timer-status').textContent = 'Timer reset.';
}

$('add').addEventListener('click', () => openForm());
$('cancel').addEventListener('click', closeForm);
$('task-form').addEventListener('submit', submitTask);
$('search').addEventListener('input', renderTasks);
$('filter').addEventListener('change', renderTasks);
$('sort').addEventListener('change', renderTasks);
$('theme').addEventListener('click', () => setTheme(!document.body.classList.contains('dark')));
$('start').addEventListener('click', startTimer);
$('pause').addEventListener('click', pauseTimer);
$('reset').addEventListener('click', resetTimer);
try { setTheme(localStorage.getItem('studyquest-theme') === 'dark'); } catch { setTheme(false); }
updateDashboard();
showTime();
// End of StudyQuest application
