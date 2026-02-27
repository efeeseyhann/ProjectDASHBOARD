// FRC Dashboard - Task Management Module

// State Management
const API_URL = 'http://localhost/ProjectDASHBOARD/api/tasks.php';
let tasks = [];
let currentFilter = 'Tümü';
let currentStatusFilter = 'ongoing';
let editingTaskId = null;
let statusChangeTaskId = null;
let deletingTaskId = null;

// Initialize on page load
document.addEventListener('DOMContentLoaded', function () {
    initializeTaskModule();
});

// Initialize Task Module
async function initializeTaskModule() {
    await loadTasksFromAPI();
    setupEventListeners();
    setupFilterStyles();
    renderTasks();
}

// Load tasks from API
async function loadTasksFromAPI() {
    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error('Network response was not ok');
        tasks = await response.json();
    } catch (error) {
        console.error('Error loading tasks:', error);
        // Fallback or empty state could be handled here
        tasks = [];
    }
}

// NOTE: sanitizeString is handled by PHP now, but kept if needed for UI input
function sanitizeString(str) {
    if (!str) return '';
    return str
        .replace(/Ã¼/g, 'ü').replace(/Ã¶/g, 'ö').replace(/ÅŸ/g, 'ş').replace(/Ä±/g, 'ı').replace(/Ä°/g, 'İ').replace(/Ã§/g, 'ç').replace(/ÄŸ/g, 'ğ')
        .replace(/Ãœ/g, 'Ü').replace(/Ã–/g, 'Ö').replace(/Åž/g, 'Ş').replace(/Ã‡/g, 'Ç').replace(/Äž/g, 'Ğ')
        .replace(/Ã/g, '');
}

// Save is now individual Update/Create calls, removed generic saveTasksToStorage


// Setup Event Listeners
function setupEventListeners() {
    // 1. Status Cards
    const statusCards = document.querySelectorAll('.status-card');
    statusCards.forEach(card => {
        card.addEventListener('click', function () {
            // Update active state
            statusCards.forEach(c => c.classList.remove('active'));
            this.classList.add('active');

            // Update filter
            currentStatusFilter = this.getAttribute('data-status-filter');
            renderTasks();
        });
    });

    // 2. Department Filters
    const deptButtons = document.querySelectorAll('.department-filter');
    deptButtons.forEach(button => {
        button.addEventListener('click', function () {
            // Update active state
            deptButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');

            // Update filter
            currentFilter = this.getAttribute('data-department');
            renderTasks();
        });
    });

    // 3. Add Task Button
    const addTaskBtn = document.getElementById('addTaskBtn');
    if (addTaskBtn) {
        addTaskBtn.addEventListener('click', openCreateTaskModal);
    }

    // 4. Search
    const searchInput = document.getElementById('taskSearchInput');
    if (searchInput) {
        searchInput.addEventListener('input', renderTasks);
    }

    // Modals & Forms
    const cancelTaskBtn = document.getElementById('cancelTaskBtn');
    if (cancelTaskBtn) cancelTaskBtn.addEventListener('click', closeTaskModal);

    const taskForm = document.getElementById('taskForm');
    if (taskForm) taskForm.addEventListener('submit', handleTaskFormSubmit);

    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    if (confirmDeleteBtn) confirmDeleteBtn.addEventListener('click', confirmDelete);

    const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
    if (cancelDeleteBtn) cancelDeleteBtn.addEventListener('click', closeDeleteModal);

    // Date Constraint
    const startDateInput = document.getElementById('taskDeadlineStart');
    const endDateInput = document.getElementById('taskDeadlineEnd');
    if (startDateInput && endDateInput) {
        startDateInput.addEventListener('change', function () {
            endDateInput.min = this.value;
            if (endDateInput.value && endDateInput.value < this.value) {
                endDateInput.value = this.value;
            }
        });
    }
}

// Render Tasks
function renderTasks() {
    const container = document.getElementById('taskListContainer');
    if (!container) return;

    // 1. Calculate Counts for Cards (Global stats before filtering)
    calculateAndRenderCounts();

    // 2. Filter Tasks
    const searchInput = document.getElementById('taskSearchInput');
    const searchQuery = searchInput ? searchInput.value.toLowerCase().trim() : '';

    let filteredTasks = tasks;

    // Filter by Search
    if (searchQuery) {
        filteredTasks = filteredTasks.filter(task =>
            task.title.toLowerCase().includes(searchQuery) ||
            task.description.toLowerCase().includes(searchQuery) ||
            task.assignedTo.some(person => person.toLowerCase().includes(searchQuery))
        );
    }

    // Filter by Department
    if (currentFilter !== 'Tümü' && currentFilter !== 'Hepsi') {
        filteredTasks = filteredTasks.filter(task => task.department === currentFilter);
    }

    // Filter by Status Card
    const today = new Date().toISOString().split('T')[0];
    const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    if (currentStatusFilter === 'ongoing') {
        // Show all active tasks (not completed)
        filteredTasks = filteredTasks.filter(task => task.status !== 'Tamamlandı');
    } else if (currentStatusFilter === 'upcoming') {
        // Due within 7 days AND not completed
        filteredTasks = filteredTasks.filter(task =>
            task.status !== 'Tamamlandı' &&
            task.deadlineEnd >= today &&
            task.deadlineEnd <= sevenDaysFromNow
        );
    } else if (currentStatusFilter === 'overdue') {
        // Due date passed AND not completed
        filteredTasks = filteredTasks.filter(task =>
            task.status !== 'Tamamlandı' &&
            task.deadlineEnd < today
        );
    }

    // Update list count
    const taskCountEl = document.getElementById('taskCount');
    if (taskCountEl) taskCountEl.textContent = `${filteredTasks.length} Görev`;

    // 3. Render
    if (filteredTasks.length === 0) {
        container.innerHTML = `
            <div class="h-64 flex flex-col items-center justify-center text-center opacity-50">
                <span class="material-symbols-outlined text-6xl text-slate-600 mb-4">search_off</span>
                <p class="text-slate-400 text-lg">Bu kriterlere uygun görev bulunamadı.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = filteredTasks.map((task, index) => {
        const isLastOne = index === filteredTasks.length - 1;
        const deptIcon = getDepartmentIcon(task.department);

        return `
            <div class="group relative bg-slate-800/30 hover:bg-slate-800/60 border border-slate-700/50 hover:border-slate-600 rounded-xl p-4 transition-all duration-300 animate-slide-in cursor-pointer mb-2"
                onclick="openTaskDetail('${task.id}')"
                style="animation-delay: ${index * 50}ms">
                
                <div class="flex items-center gap-4">
                    <!-- Icon Box -->
                    <div class="shrink-0 p-3 rounded-xl bg-[#0f172a] border border-slate-700/50 group-hover:border-primary/30 group-hover:scale-105 transition-all text-gray-400 group-hover:text-primary">
                        <span class="material-symbols-outlined text-2xl">${deptIcon}</span>
                    </div>

                    <!-- Content -->
                    <div class="flex-1 min-w-0">
                        <div class="flex items-center justify-between gap-4">
                            <div>
                                <h4 class="text-white font-bold text-lg mb-1 group-hover:text-primary transition-colors truncate pr-2 leading-tight">
                                    ${escapeHtml(task.title)}
                                </h4>
                                <div class="flex items-center gap-3 text-xs">
                                    <span class="text-slate-400 flex items-center gap-1">
                                        <span class="material-symbols-outlined text-[14px]">calendar_today</span>
                                        ${formatDate(task.deadlineEnd)}
                                    </span>
                                    <span class="w-1 h-1 rounded-full bg-slate-600"></span>
                                    <span class="text-slate-400 truncate max-w-[150px]">
                                        ${(task.assignedTo || []).join(', ')}
                                    </span>
                                </div>
                            </div>
                            
                            <div class="flex items-center gap-3 shrink-0">
                                <!-- Actions (Hover only) -->
                                <div class="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onclick="event.stopPropagation(); openEditTaskModal('${task.id}')" 
                                        class="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white transition-colors border border-slate-600 shadow-lg" title="Düzenle">
                                        <span class="material-symbols-outlined text-lg">edit</span>
                                    </button>
                                    <button onclick="event.stopPropagation(); openDeleteModal('${task.id}')" 
                                        class="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-500 hover:text-red-400 transition-colors border border-red-500/20 shadow-lg" title="Sil">
                                        <span class="material-symbols-outlined text-lg">delete</span>
                                    </button>
                                </div>

                                <!-- Badges -->
                                <div class="flex flex-col items-end gap-2">
                                    <span onclick="event.stopPropagation(); openStatusSelectModal('${task.id}')" 
                                        class="badge ${getStatusBadgeClass(task.status)} text-xs py-1.5 px-3 cursor-pointer hover:scale-105 transition-transform shadow-sm hover:shadow-md border border-white/5">
                                        ${task.status}
                                    </span>
                                    <span class="badge ${getDepartmentBadgeClass(task.department)} text-xs py-1.5 px-3 opacity-90">
                                        ${task.department}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Calculate Global Counts for Cards
function calculateAndRenderCounts() {
    const today = new Date().toISOString().split('T')[0];
    const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Assuming ongoing = not completed
    const ongoingCount = tasks.filter(t => t.status !== 'Tamamlandı').length;

    const upcomingCount = tasks.filter(t =>
        t.status !== 'Tamamlandı' &&
        t.deadlineEnd >= today &&
        t.deadlineEnd <= sevenDaysFromNow
    ).length;

    const overdueCount = tasks.filter(t =>
        t.status !== 'Tamamlandı' &&
        t.deadlineEnd < today
    ).length;

    const elOngoing = document.getElementById('count-ongoing');
    const elUpcoming = document.getElementById('count-upcoming');
    const elOverdue = document.getElementById('count-overdue');

    if (elOngoing) animateValue(elOngoing, parseInt(elOngoing.innerText) || 0, ongoingCount, 500);
    if (elUpcoming) animateValue(elUpcoming, parseInt(elUpcoming.innerText) || 0, upcomingCount, 500);
    if (elOverdue) animateValue(elOverdue, parseInt(elOverdue.innerText) || 0, overdueCount, 500);
}

function animateValue(obj, start, end, duration) {
    if (start === end) return;
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        obj.innerHTML = Math.floor(progress * (end - start) + start);
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.innerHTML = end;
        }
    };
    window.requestAnimationFrame(step);
}

function getDepartmentIcon(dept) {
    switch (dept) {
        case 'Mekanik': return 'build'; // Wrench
        case 'Yazılım': return 'terminal'; // Code/Terminal
        case 'Elektrik': return 'bolt'; // Lightning
        case 'PR': return 'campaign'; // Megaphone
        default: return 'work';
    }
}

// Helper: Setup Filter Styles and Animations
function setupFilterStyles() {
    // We can add simple animation styles here
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }
        .animate-slide-in {
            animation: slideIn 0.4s ease-out forwards;
        }
        
        .status-card.active {
            border-color: currentColor; 
            box-shadow: 0 0 15px rgba(0,0,0,0.3);
            transform: translateY(-2px);
        }
        /* Color handling for active cards handled via JS toggling classes or CSS specifics */
        .status-card[data-status-filter="ongoing"].active {
            border-color: #3b82f6; /* blue-500 */
            background: linear-gradient(145deg, rgba(59,130,246,0.1), rgba(15,23,42,1));
        }
        .status-card[data-status-filter="upcoming"].active {
            border-color: #f97316; /* orange-500 */
            background: linear-gradient(145deg, rgba(249,115,22,0.1), rgba(15,23,42,1));
        }
        .status-card[data-status-filter="overdue"].active {
            border-color: #ef4444; /* red-500 */
            background: linear-gradient(145deg, rgba(239,68,68,0.1), rgba(15,23,42,1));
        }
        
        /* Department Filter Active Styling */
        .department-filter.active {
            color: #fff;
            background-color: #334155;
            box-shadow: inset 0 2px 4px rgba(0,0,0,0.1);
        }
        .department-filter[data-department="Tümü"].active { border-bottom: 2px solid #94a3b8; }
        .department-filter[data-department="Mekanik"].active { border-bottom: 2px solid #f97316; color: #fdba74; }
        .department-filter[data-department="Yazılım"].active { border-bottom: 2px solid #3abff8; color: #7dd3fc; }
        .department-filter[data-department="Elektrik"].active { border-bottom: 2px solid #facc15; color: #fde047; }
        .department-filter[data-department="PR"].active { border-bottom: 2px solid #a855f7; color: #d8b4fe; }
    `;
    document.head.appendChild(style);
}

// Function to handle opening the detail modal (Read Only)
function openTaskDetail(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    document.getElementById('detailTitle').textContent = task.title;
    document.getElementById('detailDescription').textContent = task.description;

    const deptEl = document.getElementById('detailDepartment');
    deptEl.className = `badge ${getDepartmentBadgeClass(task.department)}`;
    deptEl.textContent = task.department;

    const statusEl = document.getElementById('detailStatus');
    statusEl.className = `badge ${getStatusBadgeClass(task.status)}`;
    statusEl.textContent = task.status;

    document.getElementById('detailDates').textContent = `${formatDate(task.deadlineStart)} - ${formatDate(task.deadlineEnd)}`;

    const assignedContainer = document.getElementById('detailAssigned');
    assignedContainer.innerHTML = task.assignedTo.map(person =>
        `<span class="badge badge-secondary text-sm px-3 py-1">${person}</span>`
    ).join('');

    const editBtn = document.getElementById('detailEditBtn');
    editBtn.onclick = function () {
        closeTaskDetail();
        setTimeout(() => openEditTaskModal(taskId), 300);
    };

    const deleteBtn = document.getElementById('detailDeleteBtn');
    deleteBtn.onclick = function () {
        closeTaskDetail();
        setTimeout(() => openDeleteModal(taskId), 300);
    };

    const modal = document.getElementById('taskDetailModal');
    if (modal) {
        modal.classList.remove('hidden');
        document.body.classList.add('no-scroll');
        setTimeout(() => {
            modal.classList.remove('opacity-0');
            modal.querySelector('.modal-content').classList.remove('scale-95');
            modal.querySelector('.modal-content').classList.add('scale-100');
        }, 10);
    }
}

function closeTaskDetail() {
    const modal = document.getElementById('taskDetailModal');
    if (modal) {
        modal.classList.add('opacity-0');
        modal.querySelector('.modal-content').classList.remove('scale-100');
        modal.querySelector('.modal-content').classList.add('scale-95');

        setTimeout(() => {
            modal.classList.add('hidden');
            document.body.classList.remove('no-scroll');
        }, 300);
    }
}

window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
        closeTaskDetail();
    }
});

document.addEventListener('click', function (e) {
    const detailModal = document.getElementById('taskDetailModal');
    if (detailModal && !detailModal.classList.contains('hidden') && e.target === detailModal) {
        closeTaskDetail();
    }

    const statusModal = document.getElementById('statusSelectModal');
    if (statusModal && !statusModal.classList.contains('hidden') && e.target === statusModal) {
        closeStatusSelectModal();
    }
});

function openStatusSelectModal(taskId) {
    statusChangeTaskId = taskId;
    const modal = document.getElementById('statusSelectModal');
    if (modal) {
        modal.classList.remove('hidden');
        document.body.classList.add('no-scroll');
        setTimeout(() => {
            modal.classList.remove('opacity-0');
            modal.querySelector('.modal-content').classList.remove('scale-95');
            modal.querySelector('.modal-content').classList.add('scale-100');
        }, 10);
    }
}

function closeStatusSelectModal() {
    const modal = document.getElementById('statusSelectModal');
    if (modal) {
        modal.classList.add('opacity-0');
        modal.querySelector('.modal-content').classList.remove('scale-100');
        modal.querySelector('.modal-content').classList.add('scale-95');
        setTimeout(() => {
            modal.classList.add('hidden');
            document.body.classList.remove('no-scroll');
        }, 200);
    }
    statusChangeTaskId = null;
}

async function updateTaskStatus(newStatus) {
    if (statusChangeTaskId) {
        const task = tasks.find(t => t.id == statusChangeTaskId); // Ensure loose equality for ID
        if (task) {
            try {
                const response = await fetch(API_URL, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: statusChangeTaskId, status: newStatus })
                });

                if (response.ok) {
                    task.status = newStatus; // Optimistic update
                    renderTasks();
                    const detailStatus = document.getElementById('detailStatus');
                    if (detailStatus && !document.getElementById('taskDetailModal').classList.contains('hidden')) {
                        detailStatus.className = `badge ${getStatusBadgeClass(newStatus)}`;
                        detailStatus.textContent = newStatus;
                    }
                }
            } catch (error) {
                console.error('Failed to update status:', error);
                alert('Durum güncellenemedi.');
            }
        }
    }
    closeStatusSelectModal();
}

function openCreateTaskModal() {
    editingTaskId = null;
    const titleElement = document.getElementById('taskModalTitle');
    titleElement.innerHTML = '<span class="material-symbols-outlined text-primary">assignment_add</span> Yeni Görev Ekle';
    document.getElementById('taskForm').reset();

    // Default Dates
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('taskDeadlineStart').value = today;
    document.getElementById('taskDeadlineStart').min = today;
    document.getElementById('taskDeadlineEnd').value = today;
    document.getElementById('taskDeadlineEnd').min = today;

    const modal = document.getElementById('taskModal');
    if (modal) {
        modal.style.display = 'flex';
        document.body.classList.add('no-scroll');
        setTimeout(() => modal.classList.add('active'), 10);
    }
}

function openEditTaskModal(taskId) {
    editingTaskId = taskId;
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const titleElement = document.getElementById('taskModalTitle');
    titleElement.innerHTML = '<span class="material-symbols-outlined text-primary">edit</span> Görevi Düzenle';
    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDescription').value = task.description;
    document.getElementById('taskDepartment').value = task.department;
    document.getElementById('taskStatus').value = task.status;
    document.getElementById('taskDeadlineStart').value = task.deadlineStart;
    document.getElementById('taskDeadlineEnd').value = task.deadlineEnd;

    // Assigned To
    const assignedSelect = document.getElementById('taskAssignedTo');
    Array.from(assignedSelect.options).forEach(option => {
        option.selected = task.assignedTo.includes(option.value);
    });

    const modal = document.getElementById('taskModal');
    if (modal) {
        modal.style.display = 'flex';
        document.body.classList.add('no-scroll');
        setTimeout(() => modal.classList.add('active'), 10);
    }
}

function closeTaskModal() {
    const modal = document.getElementById('taskModal');
    if (modal) {
        modal.classList.remove('active');
        document.body.classList.remove('no-scroll');
        setTimeout(() => modal.style.display = 'none', 300);
    }
    editingTaskId = null;
}

function handleTaskFormSubmit(event) {
    event.preventDefault();
    const title = document.getElementById('taskTitle').value.trim();
    const description = document.getElementById('taskDescription').value.trim();
    const department = document.getElementById('taskDepartment').value;
    const status = document.getElementById('taskStatus').value;
    const deadlineStart = document.getElementById('taskDeadlineStart').value;
    const deadlineEnd = document.getElementById('taskDeadlineEnd').value;
    const assignedSelect = document.getElementById('taskAssignedTo');
    const assignedTo = Array.from(assignedSelect.selectedOptions).map(option => option.value);

    if (assignedTo.length === 0) {
        alert('En az bir kişi atamalısınız!');
        return;
    }

    const taskData = {
        title, description, assignedTo, department, status, deadlineStart, deadlineEnd
    };

    if (editingTaskId) {
        updateTask(editingTaskId, taskData);
    } else {
        createTask(taskData);
    }
    closeTaskModal();
}

async function createTask(taskData) {
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(taskData)
        });

        if (response.ok) {
            const result = await response.json();
            await loadTasksFromAPI();
            renderTasks();
        } else {
            console.error('API Error:', await response.text());
        }
    } catch (error) {
        console.error('Error creating task:', error);
    }
}

async function updateTask(taskId, taskData) {
    try {
        const response = await fetch(API_URL, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: taskId, ...taskData })
        });

        if (response.ok) {
            await loadTasksFromAPI();
            renderTasks();
        }
    } catch (error) {
        console.error('Error updating task:', error);
        alert('Görev güncellenemedi.');
    }
}

function openDeleteModal(taskId) {
    deletingTaskId = taskId;
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.style.display = 'flex';
        document.body.classList.add('no-scroll');
        setTimeout(() => modal.classList.add('active'), 10);
    }
}

function closeDeleteModal() {
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.remove('active');
        document.body.classList.remove('no-scroll');
        setTimeout(() => modal.style.display = 'none', 300);
    }
    deletingTaskId = null;
}

function confirmDelete() {
    if (deletingTaskId) deleteTask(deletingTaskId);
    closeDeleteModal();
}

async function deleteTask(taskId) {
    try {
        const response = await fetch(`${API_URL}?id=${taskId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            tasks = tasks.filter(t => t.id != taskId); // Optimistic removal
            renderTasks();
        }
    } catch (error) {
        console.error('Error deleting task:', error);
        alert('Görev silinemedi.');
    }
}

// Utility
function generateUniqueId() {
    return 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    const options = { day: 'numeric', month: 'short' };
    return date.toLocaleDateString('tr-TR', options);
}

function getDepartmentBadgeClass(department) {
    const classMap = {
        'PR': 'badge-dept-pr',
        'YAZILIM': 'badge-dept-yazilim',
        'Mekanik': 'badge-dept-mekanik',
        'Elektrik': 'badge-dept-elektrik'
    };
    return classMap[department] || 'badge-secondary';
}

function getStatusBadgeClass(status) {
    const classMap = {
        'Beklemede': 'badge-pending',
        'Bekliyor': 'badge-warning',
        'Onaylandı': 'badge-approved',
        'Devam Ediyor': 'badge-in-progress',
        'Tamamlandı': 'badge-success'
    };
    return classMap[status] || 'badge-secondary';
}
