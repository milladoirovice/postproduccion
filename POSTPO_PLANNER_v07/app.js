document.addEventListener('DOMContentLoaded', () => {
    // --- REFERENCIAS AL DOM ---
    const projectForm = document.getElementById('project-form');
    const episodeForm = document.getElementById('episode-form');
    const projectsList = document.getElementById('projects-list');
    const episodesList = document.getElementById('episodes-list');
    const phasesContainer = document.getElementById('phases-container');
    const dashboard = document.getElementById('dashboard');
    const welcomeMessage = document.getElementById('welcome-message');
    const calendarEl = document.getElementById('calendar');
    const chartCanvas = document.getElementById('progress-chart').getContext('2d');
    const progressBarFill = document.getElementById('progress-bar-fill');
    const progressBarText = document.getElementById('progress-bar-text');
    const newDocBtn = document.getElementById('new-doc-btn');
    const saveBtn = document.getElementById('save-btn');
    const loadBtn = document.getElementById('load-btn');
    const printBtn = document.getElementById('print-btn');
    const fileLoader = document.getElementById('file-loader');

    // --- ESTADO DE LA APLICACIÓN ---
    let projects = JSON.parse(localStorage.getItem('projects')) || [];
    let selectedProjectId = null;
    let selectedEpisodeId = null;
    let calendar = null;
    let progressChart = null;

    // --- PLANTILLAS Y OPCIONES ---
    const phasesTemplate = [ { id: 'montaje', name: 'Montaje', color: '#3498db' }, { id: 'grafismo', name: 'Grafismo (VFX)', color: '#9b59b6' }, { id: 'color', name: 'Color', color: '#e67e22' }, { id: 'audio', name: 'Audio', color: '#1abc9c' }, { id: 'revision', name: 'Revisión (QC)', color: '#f1c40f' }, { id: 'volcado', name: 'Volcado (Master)', color: '#34495e' }];
    const statusOptions = ["NO", "WIP", "OK"];
    const statusHexColors = { "NO": "#e74c3c", "WIP": "#f39c12", "OK": "#2ecc71" };

    // --- LÓGICA PRINCIPAL Y RENDERIZADO ---
    function saveProjects() { localStorage.setItem('projects', JSON.stringify(projects)); }

    function selectProject(projectId) {
        selectedProjectId = projectId;
        selectedEpisodeId = null;
        episodeForm.classList.remove('hidden');
        renderAll();
    }

    function selectEpisode(episodeId) {
        selectedEpisodeId = episodeId;
        renderAll();
    }

    function renderAll() {
        renderProjects();
        renderEpisodes();
        renderDashboard();
    }

    function renderProjects() {
        projectsList.innerHTML = '';
        projects.forEach(project => {
            const el = document.createElement('div');
            el.className = `project-item ${project.id === selectedProjectId ? 'selected' : ''}`;
            el.textContent = project.name;
            el.dataset.id = project.id;
            projectsList.appendChild(el);
        });
    }

    function renderEpisodes() {
        episodesList.innerHTML = '';
        const project = projects.find(p => p.id === selectedProjectId);
        if (project) {
            project.episodes.forEach(episode => {
                const el = document.createElement('div');
                el.className = `episode-item ${episode.id === selectedEpisodeId ? 'selected' : ''}`;
                el.textContent = episode.name;
                el.dataset.id = episode.id;
                episodesList.appendChild(el);
            });
        }
    }
    
    function renderDashboard() {
        printBtn.disabled = !(selectedProjectId && selectedEpisodeId);
        if (!selectedProjectId || !selectedEpisodeId) {
            dashboard.classList.add('hidden');
            welcomeMessage.classList.remove('hidden');
            return;
        }
        dashboard.classList.remove('hidden');
        welcomeMessage.classList.add('hidden');
        renderPhases();
        renderProgressModule();
        initializeOrUpdateCalendar();
        initializeOrUpdateChart();
        if (calendar) { setTimeout(() => calendar.render(), 10); }
    }

    function renderPhases() {
        phasesContainer.innerHTML = '';
        const episode = getSelectedEpisode();
        if (!episode) return;
        phasesTemplate.forEach(phaseInfo => {
            const phaseState = episode.phases.find(p => p.id === phaseInfo.id) || {};
            const currentColor = phaseState.color || phaseInfo.color;
            const { status = 'NO', startDate = '', durationDays = '' } = phaseState;
            const card = document.createElement('div');
            card.className = 'phase-card';
            card.innerHTML = `<div class="phase-card-header"><h3>${phaseInfo.name}</h3><input type="color" class="phase-color-picker" value="${currentColor}" data-phase-id="${phaseInfo.id}"></div><div class="phase-planning"><label>Inicio:</label><input type="date" class="start-date" value="${startDate}" data-phase-id="${phaseInfo.id}"></div><div class="phase-planning"><label>Jornadas:</label><input type="number" class="duration-days" placeholder="Días" min="1" value="${durationDays}" data-phase-id="${phaseInfo.id}"></div><select class="status-select" data-phase-id="${phaseInfo.id}"></select>`;
            const select = card.querySelector('.status-select');
            statusOptions.forEach(opt => select.add(new Option(opt, opt, false, opt === status)));
            updateSelectColor(select, status);
            select.addEventListener('change', (e) => { updatePhaseData(e.target.dataset.phaseId, { status: e.target.value }); updateSelectColor(e.target, e.target.value); renderProgressModule(); initializeOrUpdateChart(); });
            card.querySelector('.start-date').addEventListener('change', (e) => { updatePhaseData(e.target.dataset.phaseId, { startDate: e.target.value }); initializeOrUpdateCalendar(); });
            card.querySelector('.duration-days').addEventListener('input', (e) => { updatePhaseData(e.target.dataset.phaseId, { durationDays: e.target.value }); initializeOrUpdateCalendar(); });
            card.querySelector('.phase-color-picker').addEventListener('input', (e) => { updatePhaseData(e.target.dataset.phaseId, { color: e.target.value }); initializeOrUpdateCalendar(); });
            phasesContainer.appendChild(card);
        });
    }

    function renderProgressModule() {
        const episode = getSelectedEpisode();
        if (!episode) return;
        let progressValue = 0;
        phasesTemplate.forEach(pt => { const status = (episode.phases.find(p => p.id === pt.id)?.status) || 'NO'; if (status === 'WIP') progressValue += 0.5; else if (status === 'OK') progressValue += 1; });
        const percentage = Math.round((progressValue / phasesTemplate.length) * 100);
        progressBarFill.style.width = `${percentage}%`;
        progressBarText.textContent = `${percentage}% Completado`;
    }
    
    function getSelectedEpisode() { if (!selectedProjectId || !selectedEpisodeId) return null; const project = projects.find(p => p.id === selectedProjectId); return project ? project.episodes.find(e => e.id === selectedEpisodeId) : null; }
    function updatePhaseData(phaseId, newData) { const episode = getSelectedEpisode(); if (!episode) return; let phase = episode.phases.find(p => p.id === phaseId); if (!phase) { phase = { id: phaseId }; episode.phases.push(phase); } Object.assign(phase, newData); saveProjects(); }
    function updateSelectColor(selectElement, status) { selectElement.className = 'status-select'; if (status) selectElement.classList.add(`status-${status}`); }
    
    // --- LIBRERÍAS EXTERNAS ---
    function initializeOrUpdateCalendar() {
        const episode = getSelectedEpisode();
        const events = episode ? episode.phases.filter(p => p.startDate && p.durationDays > 0).map(p => {
            const phaseInfo = phasesTemplate.find(pt => pt.id === p.id);
            const startUTC = new Date(p.startDate + 'T00:00:00Z');
            const endUTC = new Date(startUTC);
            endUTC.setUTCDate(endUTC.getUTCDate() + parseInt(p.durationDays, 10));
            const eventColor = p.color || phaseInfo.color;
            return { title: phaseInfo.name, start: p.startDate, end: endUTC.toISOString().split('T')[0], backgroundColor: eventColor, borderColor: eventColor };
        }) : [];
        if (calendar) { calendar.removeAllEvents(); calendar.addEventSource(events); } 
        else if (calendarEl) { calendar = new FullCalendar.Calendar(calendarEl, { initialView: 'dayGridMonth', headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek' }, events: events, editable: false, height: '100%' }); calendar.render(); }
    }
    
    function initializeOrUpdateChart() {
        const episode = getSelectedEpisode();
        if (!episode) return;
        const statusCounts = { "NO": 0, "WIP": 0, "OK": 0 };
        phasesTemplate.forEach(pt => { const status = (episode.phases.find(p => p.id === pt.id)?.status) || 'NO'; if (statusCounts[status] !== undefined) { statusCounts[status]++; } });
        const data = { labels: Object.keys(statusCounts), datasets: [{ data: Object.values(statusCounts), backgroundColor: Object.values(statusHexColors), borderColor: '#fff', borderWidth: 2 }] };
        if (progressChart) { progressChart.data = data; progressChart.update(); } 
        else if (chartCanvas) { progressChart = new Chart(chartCanvas, { type: 'doughnut', data: data, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right' } } } }); }
    }

    // --- FUNCIONES DE GESTIÓN DE DATOS ---
    function createNewDocument() {
        if (confirm("¿Estás seguro? Todo el trabajo actual se borrará.")) {
            projects = []; selectedProjectId = null; selectedEpisodeId = null;
            saveProjects(); location.reload();
        }
    }

    function saveDataToFile() {
        const dataStr = JSON.stringify(projects, null, 2);
        const blob = new Blob([dataStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `postpro-planner-backup-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    function loadDataFromFile() { fileLoader.click(); }
    
    fileLoader.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const loadedProjects = JSON.parse(e.target.result);
                if (Array.isArray(loadedProjects)) {
                    projects = loadedProjects; selectedProjectId = null; selectedEpisodeId = null;
                    saveProjects(); renderAll(); alert("¡Datos cargados correctamente!");
                } else { throw new Error("Formato de archivo no válido."); }
            } catch (error) { alert("Error al cargar el archivo."); console.error(error); }
        };
        reader.readAsText(file);
        fileLoader.value = '';
    });
    
    function generatePrintableReport() {
        const project = projects.find(p => p.id === selectedProjectId);
        const episode = getSelectedEpisode();
        if (!project || !episode) return;
        let reportHTML = `<!DOCTYPE html><html lang="es"><head><title>Reporte de Posproducción</title><style>body{font-family:sans-serif;margin:20px}h1,h2{color:#333;border-bottom:2px solid #eee;padding-bottom:5px}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ccc;padding:10px;text-align:left}th{background-color:#f2f2f2}.status-box{padding:5px;color:white;text-align:center;border-radius:4px;font-weight:bold}.status-NO{background-color:#e74c3c}.status-WIP{background-color:#f39c12}.status-OK{background-color:#2ecc71}@media print{body{margin:0}.no-print{display:none}}</style></head><body><h1>Reporte de Posproducción</h1><h2>Proyecto: ${project.name}</h2><h3>Episodio: ${episode.name}</h3><button class="no-print" onclick="window.print()">Imprimir</button><table><thead><tr><th>Fase</th><th>Estado</th><th>Fecha de Inicio</th><th>Jornadas</th></tr></thead><tbody>`;
        phasesTemplate.forEach(phaseInfo => {
            const phaseState = episode.phases.find(p => p.id === phaseInfo.id) || {};
            const { status = 'NO', startDate = '-', durationDays = '-' } = phaseState;
            reportHTML += `<tr><td>${phaseInfo.name}</td><td><div class="status-box status-${status}">${status}</div></td><td>${startDate}</td><td>${durationDays}</td></tr>`;
        });
        reportHTML += `</tbody></table></body></html>`;
        const reportWindow = window.open('', '_blank');
        reportWindow.document.write(reportHTML);
        reportWindow.document.close();
    }

    // --- MANEJADORES DE EVENTOS ---
    projectsList.addEventListener('click', (e) => { const item = e.target.closest('.project-item'); if (item) selectProject(item.dataset.id); });
    episodesList.addEventListener('click', (e) => { const item = e.target.closest('.episode-item'); if (item) selectEpisode(item.dataset.id); });
    projectForm.addEventListener('submit', (e) => { e.preventDefault(); const name = document.getElementById('project-name').value.trim(); if(!name) return; projects.push({ id: `proj_${Date.now()}`, name, episodes: [] }); saveProjects(); renderProjects(); projectForm.reset(); });
    episodeForm.addEventListener('submit', (e) => { e.preventDefault(); const name = document.getElementById('episode-name').value.trim(); if(!name) return; const project = projects.find(p => p.id === selectedProjectId); if (project) { project.episodes.push({ id: `ep_${Date.now()}`, name, phases: [] }); saveProjects(); renderEpisodes(); e.target.reset(); } });
    newDocBtn.addEventListener('click', createNewDocument);
    saveBtn.addEventListener('click', saveDataToFile);
    loadBtn.addEventListener('click', loadDataFromFile);
    printBtn.addEventListener('click', generatePrintableReport);

    // --- CARGA INICIAL ---
    renderAll();
    }
   // --- LÓGICA PWA ---
   if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').then(registration => {
            console.log('ServiceWorker registration successful with scope: ', registration.scope);
        }, err => {
            console.log('ServiceWorker registration failed: ', err);
});
