
  /**
   * 01. ESTADO GLOBAL DE LA APLICACIÓN
   */
  const AppState = {
    globalRoster: JSON.parse(localStorage.getItem('arma3_globalRoster')) || [
      { id: '1', name: 'Martinez' },
      { id: '2', name: 'Leyton' },
      { id: '3', name: 'Tommy' },
      { id: '4', name: 'Ravel' },
      { id: '5', name: 'Fox' },
      { id: '6', name: 'Wences' },
      { id: '7', name: 'Marsh' },
      { id: '8', name: 'Raccon' },
      { id: '9', name: 'Hellou' },
      { id: '10', name: 'Sylenth' },
      { id: '11', name: 'Guaren' },
      { id: '12', name: 'Saiko' },
      { id: '13', name: 'Rosas' },
      { id: '14', name: 'Beli' },
      { id: '15', name: 'Spartan' },
      { id: '16', name: 'Muñoz' },
      { id: '17', name: 'Valko' },
      { id: '18', name: 'Kennedy' }
    ],
    missionsData: JSON.parse(localStorage.getItem('arma3_missionsData')) || {},
    missionNotesData: JSON.parse(localStorage.getItem('arma3_missionNotesData')) || {},
    orbatsData: JSON.parse(localStorage.getItem('arma3_orbatsData')) || {},
    currentAttendance: {}
  };

  /**
   * 02. UTILIDADES Y FUNCIONES AUXILIARES
   */
  const Utils = {
    escapeHTML(str) {
      if (str === undefined || str === null) return '';
      return String(str).replace(/[&<>"']/g, (m) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
      }[m]));
    },

    isObject(value) {
      return value && typeof value === 'object' && !Array.isArray(value);
    },

    makeSafeId(value) {
      return String(value).replace(/[^a-zA-Z0-9_-]/g, '_');
    },

    normalizeRosterItems(roster) {
      if (!Array.isArray(roster)) return [];
      return roster.map(member => ({
        id: String(member?.id ?? '').trim(),
        name: String(member?.name ?? '').trim(),
        inactive: Boolean(member?.inactive)
      })).filter(member => member.id !== '' && member.name !== '');
    },

    isNonEmptyValue(value) {
      return value !== undefined && value !== null && String(value).trim() !== '';
    },

    isValidDateKey(value) {
      return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
    },

    isValidAttendanceStatus(value) {
      return ['Presente', 'Ausente', 'Justificado'].includes(String(value));
    },

    validateOrbatBucket(bucket) {
      if (!this.isObject(bucket)) return false;
      return Object.keys(bucket).every(key => this.isNonEmptyValue(key) && this.isNonEmptyValue(bucket[key]));
    },

    validateBackupPayload(imported) {
      if (!this.isObject(imported)) return false;
      if (!Array.isArray(imported.globalRoster) || imported.globalRoster.length === 0) return false;
      if (!imported.globalRoster.every(member => this.isObject(member) && this.isNonEmptyValue(member.id) && this.isNonEmptyValue(member.name))) return false;
      if (!this.isObject(imported.missionsData)) return false;
      if (!Object.keys(imported.missionsData).every(date => this.isValidDateKey(date) && this.isObject(imported.missionsData[date]) && Object.keys(imported.missionsData[date]).every(memberId => this.isNonEmptyValue(memberId) && this.isValidAttendanceStatus(imported.missionsData[date][memberId])))) return false;
      if (imported.missionNotesData !== undefined) {
        if (!this.isObject(imported.missionNotesData)) return false;
        if (!Object.keys(imported.missionNotesData).every(date => this.isValidDateKey(date) && typeof imported.missionNotesData[date] === 'string')) return false;
      }
      if (imported.orbatsData !== undefined) {
        if (!this.isObject(imported.orbatsData)) return false;
        if (!Object.keys(imported.orbatsData).every(date => this.isValidDateKey(date) && this.isObject(imported.orbatsData[date]))) return false;
      }
      return true;
    },

    normalizeBackupData(imported) {
      const globalRoster = this.normalizeRosterItems(imported.globalRoster);
      const missionsData = {};
      Object.keys(imported.missionsData).forEach(date => {
        const day = imported.missionsData[date];
        if (!this.isObject(day)) return;
        missionsData[date] = {};
        Object.keys(day).forEach(memberId => {
          const status = String(day[memberId]).trim();
          if (this.isNonEmptyValue(memberId) && this.isValidAttendanceStatus(status)) {
            missionsData[date][String(memberId).trim()] = status;
          }
        });
      });

      const missionNotesData = {};
      if (this.isObject(imported.missionNotesData)) {
        Object.keys(imported.missionNotesData).forEach(date => {
          if (!this.isValidDateKey(date)) return;
          missionNotesData[date] = String(imported.missionNotesData[date] ?? '').trim();
        });
      }

      const orbatsData = {};
      if (this.isObject(imported.orbatsData)) {
        Object.keys(imported.orbatsData).forEach(date => {
          const item = imported.orbatsData[date];
          if (!this.isObject(item)) return;
          const normalized = {
            confirmed: Boolean(item.confirmed),
            type: ['REGULAR', 'SPECIAL'].includes(item.type) ? item.type : 'REGULAR'
          };
          if (this.isObject(item.shared)) normalized.shared = this.normalizeOrbatBucket(item.shared);
          if (this.isObject(item.REGULAR)) normalized.REGULAR = this.normalizeOrbatBucket(item.REGULAR);
          if (this.isObject(item.SPECIAL)) normalized.SPECIAL = this.normalizeOrbatBucket(item.SPECIAL);
          orbatsData[date] = normalized;
        });
      }

      return { globalRoster, missionsData, missionNotesData, orbatsData };
    },

    normalizeOrbatBucket(bucket) {
      const normalized = {};
      if (!this.isObject(bucket)) return normalized;
      Object.keys(bucket).forEach(key => {
        if (this.isNonEmptyValue(key) && this.isNonEmptyValue(bucket[key])) {
          normalized[String(key).trim()] = String(bucket[key]).trim();
        }
      });
      return normalized;
    },

    autoExpandTextarea(elem) {
      elem.style.height = 'auto';
      elem.style.height = elem.scrollHeight + 'px';
    },

    toggleSidebar() {
      document.getElementById('sidebar-drawer').classList.toggle('open');
      document.getElementById('sidebar-overlay').classList.toggle('open');
    },

    closeSidebar() {
      document.getElementById('sidebar-drawer').classList.remove('open');
      document.getElementById('sidebar-overlay').classList.remove('open');
    },

    switchView(viewName) {
      document.querySelectorAll('.view-page').forEach(el => el.classList.remove('active-page'));
      document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));

      const titleEl = document.getElementById('page-title-display');
      const subTitleEl = document.getElementById('page-subtitle-display');

      if (viewName === 'attendance') {
        document.getElementById('view-attendance').classList.add('active-page');
        document.getElementById('nav-btn-attendance').classList.add('active');
        titleEl.innerText = "Arma 3 - Control de Clan";
        subTitleEl.innerText = "SISTEMA DE ASISTENCIA Y LEGAJO OPERATIVO";
      } else if (viewName === 'orbat') {
        document.getElementById('view-orbat').classList.add('active-page');
        document.getElementById('nav-btn-orbat').classList.add('active');
        titleEl.innerText = "Arma 3 - ORBAT Operativo";
        subTitleEl.innerText = "ORDEN DE BATALLA Y ASIGNACIÓN DE ESQUADRONES";
        OrbatModule.onDateOrTypeChange();
      }

      this.closeSidebar();
    },

    getStatusClass(status) {
      if (status === 'Presente') return 'status-presente';
      if (status === 'Justificado') return 'status-justificado';
      return 'status-ausente';
    },

    exportBackup() {
      const data = {
        globalRoster: AppState.globalRoster,
        missionsData: AppState.missionsData,
        missionNotesData: AppState.missionNotesData,
        orbatsData: AppState.orbatsData
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `arma3_hq_backup_${new Date().toISOString().slice(0,10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    },

    copyTextToClipboard(text) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        return navigator.clipboard.writeText(text).catch(() => this.fallbackCopyText(text));
      }
      return this.fallbackCopyText(text);
    },

    fallbackCopyText(text) {
      return new Promise((resolve, reject) => {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'absolute';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        textarea.setSelectionRange(0, textarea.value.length);

        let successful = false;
        try {
          successful = document.execCommand('copy');
        } catch (err) {
          successful = false;
        }

        document.body.removeChild(textarea);
        if (successful) resolve();
        else reject(new Error('Clipboard fallback failed'));
      });
    },

    importBackup(e) {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const imported = JSON.parse(evt.target.result);
          if (!Utils.validateBackupPayload(imported)) {
            alert("❌ El archivo cargado no contiene un formato de respaldo válido.");
            return;
          }

          const normalized = Utils.normalizeBackupData(imported);
          AppState.globalRoster = normalized.globalRoster;
          AppState.missionsData = normalized.missionsData;
          AppState.missionNotesData = normalized.missionNotesData;
          AppState.orbatsData = normalized.orbatsData;

          RosterModule.saveGlobalRoster();
          localStorage.setItem('arma3_missionsData', JSON.stringify(AppState.missionsData));
          localStorage.setItem('arma3_missionNotesData', JSON.stringify(AppState.missionNotesData));
          localStorage.setItem('arma3_orbatsData', JSON.stringify(AppState.orbatsData));

          AttendanceModule.loadAttendanceForSelectedDate();
          HistoryModule.showMemberHistory();
          alert("✔ Copia de seguridad cargada con éxito.");
        } catch (err) {
          alert("❌ Error al procesar el archivo JSON.");
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    }
  };

  /**
   * 03. MÓDULO DE LEGAJO GENERAL Y INTEGRANTES (ROSTER)
   */
  const RosterModule = {
    showInactiveMembers: localStorage.getItem('arma3_showInactiveMembers') === 'true',

    getConsecutiveAbsences(memberId) {
      const member = AppState.globalRoster.find(m => m.id === memberId);
      if (!member || member.inactive) return 0;

      const sortedDates = Object.keys(AppState.missionsData).sort().reverse();
      let consecutiveAbsences = 0;

      for (let date of sortedDates) {
        const memberStatus = AppState.missionsData[date]?.[memberId];
        if (memberStatus === 'Ausente') {
          consecutiveAbsences++;
        } else if (memberStatus === 'Presente' || memberStatus === 'Justificado' || memberStatus === undefined) {
          break;
        }
      }
      return consecutiveAbsences;
    },

    renderGlobalRoster() {
      const list = document.getElementById('global-roster-list');
      const filterText = (document.getElementById('search-roster-input')?.value || '').toLowerCase();
      list.innerHTML = '';

      const filtered = AppState.globalRoster.filter(m => {
        if (!this.showInactiveMembers && m.inactive) return false;
        return m.name.toLowerCase().includes(filterText);
      });

      const inactiveCount = this.getInactiveCount();
      const inactiveBadge = document.getElementById('inactive-count-badge');
      if (inactiveBadge) {
        inactiveBadge.innerText = `${inactiveCount} inactivo${inactiveCount === 1 ? '' : 's'}`;
      }

      if (filtered.length === 0) {
        list.innerHTML = '<li style="color:var(--text-muted); font-size:0.85rem; padding:10px; font-family:var(--font-mono);">No hay miembros coincidentes.</li>';
        return;
      }

      filtered.forEach((member) => {
        const li = document.createElement('li');
        li.className = 'item-row';
        li.draggable = true;
        li.dataset.id = member.id;

        const consecutiveAbsences = member.inactive ? 0 : this.getConsecutiveAbsences(member.id);
        const alertHTML = (!member.inactive && consecutiveAbsences >= 2)
          ? `<span class="alert-badge" title="⚠️ Alerta: ${consecutiveAbsences} ausencias consecutivas">⚠️ ${consecutiveAbsences}A</span>`
          : '';

        const memberLabel = document.createElement('span');
        memberLabel.style.fontWeight = '600';
        memberLabel.style.fontSize = '0.95rem';
        memberLabel.innerText = member.name;

        const dragHandle = document.createElement('span');
        dragHandle.className = 'drag-handle';
        dragHandle.title = 'Arrastrar para reordenar';
        dragHandle.innerText = '⋮⋮';

        const leftRow = document.createElement('div');
        leftRow.className = 'flex-row';
        leftRow.appendChild(dragHandle);
        leftRow.appendChild(memberLabel);
        if (member.inactive) {
          const inactiveBadge = document.createElement('span');
          inactiveBadge.className = 'badge-inactive';
          inactiveBadge.innerText = 'Inactivo';
          leftRow.appendChild(inactiveBadge);
        }
        if (alertHTML) {
          const alertSpan = document.createElement('span');
          alertSpan.className = 'alert-badge';
          alertSpan.title = `⚠️ Alerta: ${consecutiveAbsences} ausencias consecutivas`;
          alertSpan.innerText = `⚠️ ${consecutiveAbsences}A`;
          leftRow.appendChild(alertSpan);
        }

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-sm';
        editBtn.style.background = 'rgba(255,255,255,0.05)';
        editBtn.style.color = 'var(--text)';
        editBtn.style.border = '1px solid var(--border)';
        editBtn.innerText = 'Editar';
        editBtn.addEventListener('click', () => this.editMember(member.id));

        const inactiveBtn = document.createElement('button');
        inactiveBtn.type = 'button';
        inactiveBtn.className = `btn btn-sm ${member.inactive ? 'btn-warning' : 'btn-secondary'}`;
        inactiveBtn.style.border = '1px solid var(--border)';
        inactiveBtn.style.background = member.inactive ? 'rgba(255, 189, 89, 0.15)' : 'rgba(255,255,255,0.05)';
        inactiveBtn.style.color = member.inactive ? 'var(--text)' : 'var(--text)';
        inactiveBtn.innerText = member.inactive ? 'Reactivar' : 'Inactivar';
        inactiveBtn.title = member.inactive
          ? 'Marcar este miembro como activo nuevamente'
          : 'Marcar este miembro como inactivo temporalmente';
        inactiveBtn.addEventListener('click', () => this.toggleInactive(member.id));

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'btn btn-danger btn-sm';
        deleteBtn.innerText = '✕';
        deleteBtn.addEventListener('click', () => this.deleteMember(member.id));

        const rightRow = document.createElement('div');
        rightRow.className = 'flex-row';
        rightRow.appendChild(editBtn);
        rightRow.appendChild(inactiveBtn);
        rightRow.appendChild(deleteBtn);

        if (member.inactive) li.classList.add('inactive');
        li.appendChild(leftRow);
        li.appendChild(rightRow);
        list.appendChild(li);
      });
    },

    toggleInactive(id) {
      const member = AppState.globalRoster.find(m => m.id === id);
      if (!member) return;
      member.inactive = !member.inactive;
      this.saveGlobalRoster();
      AttendanceModule.loadAttendanceForSelectedDate();
      HistoryModule.showMemberHistory();
      this.showRosterActionMessage(member.inactive
        ? `Miembro ${member.name} marcado como inactivo.`
        : `Miembro ${member.name} reactivado.`);
    },

    toggleInactiveFilter() {
      const checkbox = document.getElementById('toggle-inactive-members');
      this.showInactiveMembers = checkbox ? checkbox.checked : false;
      localStorage.setItem('arma3_showInactiveMembers', String(this.showInactiveMembers));
      this.renderGlobalRoster();
    },

    showRosterActionMessage(text) {
      const actionMessage = document.getElementById('roster-action-message');
      if (!actionMessage) return;
      actionMessage.innerText = text;
      clearTimeout(this._rosterActionTimer);
      this._rosterActionTimer = setTimeout(() => { actionMessage.innerText = ''; }, 3000);
    },

    getInactiveCount() {
      return AppState.globalRoster.filter(m => m.inactive).length;
    },

    isNameTaken(name, excludeId = null) {
      const normalized = name.trim().toLowerCase();
      return AppState.globalRoster.some(m => String(m.id) !== String(excludeId) && m.name.trim().toLowerCase() === normalized);
    },

    addGlobalMember() {
      const input = document.getElementById('member-name-input');
      const name = input.value.trim();
      if (!name) return;

      if (this.isNameTaken(name)) {
        alert(`❌ Ya existe un miembro llamado "${name}" en el legajo. Usa un nombre/tag distinto.`);
        return;
      }

      AppState.globalRoster.push({ id: Date.now().toString(), name: name });
      this.saveGlobalRoster();
      input.value = '';
      AttendanceModule.loadAttendanceForSelectedDate();
    },

    editMember(id) {
      const member = AppState.globalRoster.find(m => m.id === id);
      if (!member) return;

      const newName = prompt("Editar nombre / rango del operativo:", member.name);
      if (newName && newName.trim() !== "") {
        const trimmedName = newName.trim();
        if (this.isNameTaken(trimmedName, id)) {
          alert(`❌ Ya existe otro miembro llamado "${trimmedName}". Elige un nombre distinto.`);
          return;
        }
        member.name = trimmedName;
        this.saveGlobalRoster();
        AttendanceModule.loadAttendanceForSelectedDate();
        HistoryModule.showMemberHistory();
      }
    },

    deleteMember(id) {
      if (confirm("¿Eliminar este miembro del legajo general?")) {
        AppState.globalRoster = AppState.globalRoster.filter(m => m.id !== id);
        this.saveGlobalRoster();
        AttendanceModule.loadAttendanceForSelectedDate();
        HistoryModule.showMemberHistory();
      }
    },

    saveGlobalRoster(reRender = true) {
      localStorage.setItem('arma3_globalRoster', JSON.stringify(AppState.globalRoster));
      if (reRender) this.renderGlobalRoster();
      HistoryModule.updateMemberDropdown();
    },

    initDragAndDropEvents() {
      const list = document.getElementById('global-roster-list');

      list.addEventListener('dragstart', (e) => {
        const targetRow = e.target.closest('.item-row');
        if (targetRow) targetRow.classList.add('dragging');
      });

      list.addEventListener('dragend', (e) => {
        const targetRow = e.target.closest('.item-row');
        if (targetRow) {
          targetRow.classList.remove('dragging');
          this.updateOrderFromDOM();
        }
      });

      list.addEventListener('dragover', (e) => {
        e.preventDefault();
        const afterElement = this.getDragAfterElement(list, e.clientY);
        const dragging = document.querySelector('.dragging');
        if (dragging) {
          if (afterElement == null) list.appendChild(dragging);
          else list.insertBefore(dragging, afterElement);
        }
      });
    },

    getDragAfterElement(container, y) {
      const draggableElements = [...container.querySelectorAll('.item-row:not(.dragging)')];
      return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closest.offset) {
          return { offset: offset, element: child };
        } else return closest;
      }, { offset: Number.NEGATIVE_INFINITY }).element;
    },

    updateOrderFromDOM() {
      const items = [...document.querySelectorAll('#global-roster-list .item-row')];
      const visibleIds = items.map(item => item.dataset.id);
      const orderedVisible = visibleIds.map(id => AppState.globalRoster.find(m => m.id === id)).filter(Boolean);
      const hiddenMembers = AppState.globalRoster.filter(member => !visibleIds.includes(member.id));

      AppState.globalRoster = [...orderedVisible, ...hiddenMembers];
      this.saveGlobalRoster(false);
      AttendanceModule.loadAttendanceForSelectedDate();
    }
  };

  /**
   * 04. MÓDULO DE ASISTENCIA DIARIA
   */
  const AttendanceModule = {
    currentDate: '',
    hasUnsavedChanges: false,

    getSelectedDate() {
      return document.getElementById('mission-date').value;
    },

    handleDateChange() {
      const nextDate = this.getSelectedDate();
      if (this.currentDate && this.currentDate !== nextDate && this.hasUnsavedChanges) {
        const keep = confirm(
          'Hay cambios sin guardar en la asistencia actual. ' +
          'Si cambias de fecha, esos cambios se perderán.\n\n' +
          'Pulsa Aceptar para continuar y perder los cambios, o Cancelar para quedarte en la fecha actual.'
        );
        if (!keep) {
          document.getElementById('mission-date').value = this.currentDate;
          return;
        }
      }
      this.loadAttendanceForSelectedDate();
    },

    loadAttendanceForSelectedDate() {
      const date = this.getSelectedDate();
      const attendanceList = document.getElementById('date-attendance-list');
      const filterText = (document.getElementById('search-attendance-input')?.value || '').toLowerCase();
      
      attendanceList.innerHTML = '';
      if (!date) return;

      if (this.currentDate !== date) {
        const savedForDate = AppState.missionsData[date] || {};
        AppState.currentAttendance = { ...savedForDate };
        this.currentDate = date;
        this.hasUnsavedChanges = false;
      }

      const notesArea = document.getElementById('mission-notes');
      notesArea.value = AppState.missionNotesData[date] || '';
      Utils.autoExpandTextarea(notesArea);

      if (AppState.globalRoster.length === 0) {
        attendanceList.innerHTML = '<li style="color:var(--text-muted); font-size:0.85rem; padding:10px; font-family:var(--font-mono);">Agrega miembros al Legajo para pasar lista.</li>';
        this.updateAttendanceStatusIndicator();
        this.updateLiveCounter();
        return;
      }

      const filteredRoster = AppState.globalRoster
        .filter(m => !m.inactive)
        .filter(m => m.name.toLowerCase().includes(filterText));

      if (filteredRoster.length === 0) {
        attendanceList.innerHTML = '<li style="color:var(--text-muted); font-size:0.85rem; padding:10px; font-family:var(--font-mono);">Sin coincidencias en la búsqueda.</li>';
        this.updateAttendanceStatusIndicator();
        this.updateLiveCounter();
        return;
      }

      filteredRoster.forEach(member => {
        if (!AppState.currentAttendance[member.id]) {
          AppState.currentAttendance[member.id] = 'Ausente';
        }

        const status = AppState.currentAttendance[member.id];
        const statusClass = Utils.getStatusClass(status);
        const safeId = Utils.makeSafeId(member.id);

        const li = document.createElement('li');
        li.className = 'item-row';

        const nameSpan = document.createElement('span');
        nameSpan.style.fontWeight = '600';
        nameSpan.style.fontSize = '0.95rem';
        nameSpan.innerText = member.name;

        const statusBtn = document.createElement('div');
        statusBtn.id = `btn-status-sec2-${safeId}`;
        statusBtn.className = `toggle-status ${statusClass}`;
        statusBtn.innerText = status;
        statusBtn.addEventListener('click', () => this.toggleStatusInSession(member.id));

        li.appendChild(nameSpan);
        li.appendChild(statusBtn);
        attendanceList.appendChild(li);
      });

      this.updateAttendanceStatusIndicator();
      this.updateLiveCounter();
    },

    toggleStatusInSession(memberId) {
      const current = AppState.currentAttendance[String(memberId)] || 'Ausente';
      let nextStatus = 'Presente';

      if (current === 'Presente') nextStatus = 'Justificado';
      else if (current === 'Justificado') nextStatus = 'Ausente';

      AppState.currentAttendance[String(memberId)] = nextStatus;
      this.hasUnsavedChanges = true;
      
      const safeId = Utils.makeSafeId(memberId);
      const btn = document.getElementById(`btn-status-sec2-${safeId}`);
      if (btn) {
        btn.innerText = nextStatus;
        btn.className = `toggle-status ${Utils.getStatusClass(nextStatus)}`;
      }
      this.updateLiveCounter();
    },

    markAttendanceDirty() {
      this.hasUnsavedChanges = true;
      this.updateAttendanceStatusIndicator();
    },

    updateLiveCounter() {
      let pres = 0, aus = 0, jus = 0;

      AppState.globalRoster.forEach(m => {
        if (m.inactive) return;
        const st = AppState.currentAttendance[m.id] || 'Ausente';
        if (st === 'Presente') pres++;
        else if (st === 'Justificado') jus++;
        else aus++;
      });

      document.getElementById('cnt-pres').innerText = pres;
      document.getElementById('cnt-aus').innerText = aus;
      document.getElementById('cnt-jus').innerText = jus;
    },

    updateAttendanceStatusIndicator() {
      const statusLine = document.getElementById('attendance-status-line');
      if (!statusLine) return;
      if (this.hasUnsavedChanges) {
        statusLine.style.display = 'block';
        statusLine.innerText = '⚠️ Cambios sin guardar. Presiona REGISTRAR MISIÓN para conservarlos.';
      } else {
        statusLine.style.display = 'none';
      }
    },

    saveMissionData() {
      const date = this.getSelectedDate();
      if (!date) {
        alert("Por favor selecciona una fecha válida.");
        return;
      }

      const filteredAttendance = {};
      AppState.globalRoster.forEach(m => {
        if (m.inactive) return;
        filteredAttendance[m.id] = AppState.currentAttendance[m.id] || 'Ausente';
      });

      AppState.missionsData[date] = filteredAttendance;
      localStorage.setItem('arma3_missionsData', JSON.stringify(AppState.missionsData));

      const notes = document.getElementById('mission-notes').value.trim();
      if (notes) {
        AppState.missionNotesData[date] = notes;
      } else {
        delete AppState.missionNotesData[date];
      }
      localStorage.setItem('arma3_missionNotesData', JSON.stringify(AppState.missionNotesData));

      this.hasUnsavedChanges = false;
      this.updateAttendanceStatusIndicator();

      const btn = document.getElementById('btn-save-mission');
      const defaultText = 'REGISTRAR MISIÓN';
      
      btn.innerText = '✔ ¡REGISTRADO!';
      btn.classList.add('btn-saved');
      btn.disabled = true;

      setTimeout(() => {
        btn.innerText = defaultText;
        btn.classList.remove('btn-saved');
        btn.disabled = false;
      }, 1500);

      RosterModule.renderGlobalRoster();
      HistoryModule.showMemberHistory();
    },

    clearDateRecord() {
      const date = this.getSelectedDate();
      if (!date) {
        alert("Por favor selecciona una fecha válida.");
        return;
      }

      const savedForDate = AppState.missionsData[date];
      const hasAttendance = savedForDate !== undefined;
      const hasNotes = AppState.missionNotesData[date] !== undefined;

      if (!hasAttendance && !hasNotes) {
        alert(`ℹ️ No hay ningún registro guardado para la fecha ${date}.`);
        return;
      }

      // Vista previa de lo que se va a borrar, para evitar borrar la fecha equivocada.
      let pres = 0, aus = 0, jus = 0;
      if (hasAttendance) {
        Object.values(savedForDate).forEach(st => {
          if (st === 'Presente') pres++;
          else if (st === 'Justificado') jus++;
          else if (st === 'Ausente') aus++;
        });
      }
      const notePreview = AppState.missionNotesData[date];

      const confirmed = confirm(
        `⚠️ ¿Seguro que quieres borrar TODO el registro de la fecha ${date}?\n\n` +
        `Se encontró guardado:\n` +
        ` - Presentes: ${pres}\n` +
        ` - Ausentes: ${aus}\n` +
        ` - Justificados: ${jus}\n` +
        (notePreview ? ` - Observación: "${notePreview}"\n` : '') +
        `\nVerificá que esta sea la fecha correcta antes de aceptar.\n\n` +
        `Esta acción no se puede deshacer.`
      );
      if (!confirmed) return;

      delete AppState.missionsData[date];
      delete AppState.missionNotesData[date];
      localStorage.setItem('arma3_missionsData', JSON.stringify(AppState.missionsData));
      localStorage.setItem('arma3_missionNotesData', JSON.stringify(AppState.missionNotesData));

      AppState.currentAttendance = {};
      this.hasUnsavedChanges = false;

      this.loadAttendanceForSelectedDate();
      RosterModule.renderGlobalRoster();
      HistoryModule.showMemberHistory();
      this.updateAttendanceStatusIndicator();

      const btn = document.getElementById('btn-clear-mission');
      const defaultText = btn.innerHTML;
      btn.innerText = '✔ ¡Borrado!';
      btn.disabled = true;

      setTimeout(() => {
        btn.innerHTML = defaultText;
        btn.disabled = false;
      }, 1500);
    }
  };

  /**
   * 05. MÓDULO DE HOJA DE SERVICIO E HISTORIAL
   */
  const HistoryModule = {
    updateMemberDropdown() {
      const select = document.getElementById('history-member-select');
      const currentVal = select.value;
      select.innerHTML = '<option value="">-- Seleccionar --</option>';

      AppState.globalRoster.forEach(m => {
        const option = document.createElement('option');
        option.value = m.id;
        option.textContent = m.inactive ? `${m.name} (Inactivo)` : m.name;
        select.appendChild(option);
      });

      select.value = currentVal;
    },

    restoreHistoryFilters() {
      const select = document.getElementById('history-member-select');
      const statusSelect = document.getElementById('history-status-filter');
      const dateFromInput = document.getElementById('history-date-from');
      const dateToInput = document.getElementById('history-date-to');

      const storedMemberId = localStorage.getItem('arma3_historyMemberId');
      const storedStatus = localStorage.getItem('arma3_historyStatusFilter') || 'ALL';
      const storedFrom = localStorage.getItem('arma3_historyDateFrom') || '';
      const storedTo = localStorage.getItem('arma3_historyDateTo') || '';

      if (select && storedMemberId && [...select.options].some(opt => opt.value === storedMemberId)) {
        select.value = storedMemberId;
      }
      if (statusSelect) statusSelect.value = storedStatus;
      if (dateFromInput) dateFromInput.value = storedFrom;
      if (dateToInput) dateToInput.value = storedTo;
    },

    updateHistoryStorage(memberId, statusFilter, dateFrom, dateTo) {
      localStorage.setItem('arma3_historyMemberId', memberId);
      localStorage.setItem('arma3_historyStatusFilter', statusFilter);
      localStorage.setItem('arma3_historyDateFrom', dateFrom);
      localStorage.setItem('arma3_historyDateTo', dateTo);
    },

    toggleHistoryNote(noteId) {
      const noteEl = document.getElementById(noteId);
      if (noteEl) {
        noteEl.style.display = (noteEl.style.display === 'block') ? 'none' : 'block';
      }
    },

    showMemberHistory() {
      const memberId = document.getElementById('history-member-select').value;
      const statusFilter = document.getElementById('history-status-filter').value;
      const dateFrom = document.getElementById('history-date-from').value;
      const dateTo = document.getElementById('history-date-to').value;

      const historyList = document.getElementById('member-history-list');
      const statsBar = document.getElementById('member-stats-bar');
      const statusLine = document.getElementById('history-member-status');
      const selectedMember = AppState.globalRoster.find(m => m.id === memberId);
      historyList.innerHTML = '';

      if (statusLine) {
        statusLine.innerText = memberId
          ? `Estado actual: ${selectedMember?.inactive ? 'Inactivo' : 'Activo'} · Historial de ${selectedMember?.name || 'miembro seleccionado'}.`
          : 'Estado actual: selecciona un miembro para ver su historial.';
      }

      this.updateHistoryStorage(memberId, statusFilter, dateFrom, dateTo);

      if (!memberId) {
        statsBar.style.display = 'none';
        historyList.innerHTML = '<li style="color:var(--text-muted); font-size:0.85rem; padding:10px; font-family:var(--font-mono);">Selecciona un operativo para ver su hoja de servicio.</li>';
        return;
      }

      const dates = Object.keys(AppState.missionsData).sort().reverse();
      let totalMissions = 0, totalPres = 0, totalAus = 0, totalJus = 0, recordsFound = 0;

      dates.forEach((date, idx) => {
        const dayData = AppState.missionsData[date];
        if (!(dayData && dayData[memberId])) return;

        const status = dayData[memberId];
        if (statusFilter !== 'ALL' && status !== statusFilter) return;
        if (dateFrom && date < dateFrom) return;
        if (dateTo && date > dateTo) return;

        totalMissions++;
        if (status === 'Presente') totalPres++;
        else if (status === 'Justificado') totalJus++;
        else totalAus++;

        recordsFound++;
        const statusClass = Utils.getStatusClass(status);
        const hasNote = AppState.missionNotesData[date] && AppState.missionNotesData[date].trim() !== "";
        const noteElemId = `note-box-${idx}`;

        const li = document.createElement('li');
        li.style.listStyle = 'none';
        
        const row = document.createElement('div');
        row.className = 'item-row';
        row.style.marginBottom = hasNote ? '0' : '6px';

        const dateRow = document.createElement('div');
        dateRow.className = 'flex-row';

        const dateSpan = document.createElement('span');
        dateSpan.style.fontFamily = 'var(--font-mono)';
        dateSpan.style.fontSize = '0.9rem';
        dateSpan.innerText = date;
        dateRow.appendChild(dateSpan);

        let noteButton = null;
        if (hasNote) {
          noteButton = document.createElement('button');
          noteButton.type = 'button';
          noteButton.className = 'note-icon-btn';
          noteButton.title = 'Ver observación de la misión';
          noteButton.innerText = '📝';
          noteButton.addEventListener('click', () => HistoryModule.toggleHistoryNote(noteElemId));
          dateRow.appendChild(noteButton);
        }

        const actionRow = document.createElement('div');
        actionRow.className = 'flex-row';

        const statusBadge = document.createElement('div');
        statusBadge.className = `badge-static ${statusClass}`;
        statusBadge.innerText = status;

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'btn btn-danger btn-sm';
        deleteBtn.title = 'Eliminar este registro';
        deleteBtn.innerText = '✕';
        deleteBtn.addEventListener('click', () => HistoryModule.deleteHistoryRecord(date, memberId));

        actionRow.appendChild(statusBadge);
        actionRow.appendChild(deleteBtn);

        row.appendChild(dateRow);
        row.appendChild(actionRow);
        li.appendChild(row);

        if (hasNote) {
          const noteBox = document.createElement('div');
          noteBox.id = noteElemId;
          noteBox.className = 'history-note-box';
          noteBox.style.display = 'none';
          noteBox.innerHTML = `💬 <strong>Nota:</strong> ${Utils.escapeHTML(AppState.missionNotesData[date])}`;
          li.appendChild(noteBox);
        }

        historyList.appendChild(li);
      });

      if (totalMissions > 0) {
        const evaluableMissions = totalMissions - totalJus;
        const rate = evaluableMissions > 0 ? Math.round((totalPres / evaluableMissions) * 100) : 100;

        document.getElementById('stat-rate').innerText = `${rate}%`;
        document.getElementById('stat-total').innerText = totalMissions;
        document.getElementById('stat-pres').innerText = totalPres;
        document.getElementById('stat-aus').innerText = totalAus;
        document.getElementById('stat-jus').innerText = totalJus;
        statsBar.style.display = 'grid';
      } else {
        statsBar.style.display = 'none';
      }

      if (recordsFound === 0) {
        historyList.innerHTML = '<li style="color:var(--text-muted); font-size:0.85rem; padding:10px; font-family:var(--font-mono);">No se encontraron registros que coincidan con los filtros.</li>';
      }
    },

    resetHistoryFilters() {
      document.getElementById('history-member-select').value = '';
      document.getElementById('history-status-filter').value = 'ALL';
      document.getElementById('history-date-from').value = '';
      document.getElementById('history-date-to').value = '';
      this.updateHistoryStorage('', 'ALL', '', '');
      this.showMemberHistory();
    },

    deleteHistoryRecord(date, memberId) {
      if (confirm(`¿Eliminar la asistencia de la fecha ${date} para este miembro?`)) {
        if (AppState.missionsData[date]) {
          delete AppState.missionsData[date][memberId];
          
          if (Object.keys(AppState.missionsData[date]).length === 0) {
            delete AppState.missionsData[date];
            delete AppState.missionNotesData[date];
            localStorage.setItem('arma3_missionNotesData', JSON.stringify(AppState.missionNotesData));
          }

          localStorage.setItem('arma3_missionsData', JSON.stringify(AppState.missionsData));
          this.showMemberHistory();

          if (date === AttendanceModule.getSelectedDate()) {
            AttendanceModule.loadAttendanceForSelectedDate();
          }
        }
      }
    }
  };

  /**
   * 06. MÓDULO DE ORBAT (ORDEN DE BATALLA)
   */
  const OrbatModule = {
    activeType: 'REGULAR',

    initEvents() {
      document.querySelectorAll('.orbat-select').forEach(select => {
        select.addEventListener('change', (e) => this.handleRoleChange(e.target));
      });

      let resizeTimer;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => this.layoutMosaic(), 150);
      });
    },

    // Mosaico estilo Pinterest: reparte las tarjetas del ORBAT en columnas,
    // mandando cada una a la columna más baja en ese momento (medida real de
    // altura, no una fila fija), para que las tarjetas largas no dejen huecos
    // ni columnas desparejas.
    layoutMosaic() {
      const container = document.getElementById('orbat-grid');
      if (!container || !document.getElementById('view-orbat').classList.contains('active-page')) return;

      // Las tarjetas se capturan una sola vez; en las siguientes pasadas solo se reordenan.
      if (!this.mosaicCards) {
        this.mosaicCards = Array.from(container.querySelectorAll('.card'));
      }

      const minColWidth = 340;
      const gap = 20;
      const colCount = Math.max(1, Math.floor((container.clientWidth + gap) / (minColWidth + gap)));

      container.replaceChildren();
      const columns = Array.from({ length: colCount }, () => {
        const col = document.createElement('div');
        col.className = 'orbat-mosaic-col';
        container.appendChild(col);
        return { el: col, height: 0 };
      });

      this.mosaicCards.forEach(card => {
        const shortest = columns.reduce((a, b) => (b.height < a.height ? b : a));
        shortest.el.appendChild(card);
        shortest.height += card.offsetHeight;
      });
    },

    getRoleLabel(select) {
      const labelElem = select.previousElementSibling;
      return labelElem ? labelElem.innerText.trim() : 'otro rol';
    },

    // Arma "Tarjeta - Subgrupo" (ej: "1st Squad - Team 2") para identificar
    // exactamente dónde está ocupado un operativo, no solo en qué tarjeta.
    getSectionLabel(select) {
      const card = select.closest('.card');
      const cardTitleElem = card ? card.querySelector('h2') : null;
      const cardTitle = cardTitleElem ? cardTitleElem.innerText.trim() : 'otra sección';

      let subgroup = '';
      const row = select.closest('.orbat-role-row');
      let sibling = row ? row.previousElementSibling : null;
      while (sibling) {
        if (sibling.classList.contains('orbat-subgroup-title')) {
          subgroup = sibling.innerText.trim();
          break;
        }
        sibling = sibling.previousElementSibling;
      }

      return subgroup ? `${cardTitle} - ${subgroup}` : cardTitle;
    },

    // Evita que un mismo operativo quede asignado a dos roles a la vez.
    // Si ya está en otro rol, revierte la selección y avisa cuál rol ocupa
    // y en qué tarjeta/subgrupo, para no tener que ir a buscarlo a mano.
    handleRoleChange(select) {
      const value = select.value;

      if (value !== '') {
        const duplicateSelect = this.getVisibleSelects()
          .find(sel => sel !== select && sel.value === value);

        if (duplicateSelect) {
          const member = AppState.globalRoster.find(m => m.id === value);
          const memberName = member ? member.name : 'Este operativo';
          const otherRole = this.getRoleLabel(duplicateSelect);
          const otherSection = this.getSectionLabel(duplicateSelect);

          alert(
            `⚠️ ${memberName} ya está asignado como "${otherRole}" en ${otherSection}.\n\n` +
            `Un mismo operativo no puede ocupar dos roles a la vez. Quita primero esa asignación si querés moverlo aquí.`
          );

          select.value = '';
          this.saveDataSilent();
          this.populateDropdowns();
          return;
        }
      }

      this.saveDataSilent();
      this.populateDropdowns();
    },

    onDateOrTypeChange() {
      this.loadForSelectedDate();
      this.populateDropdowns();
      this.layoutMosaic();
    },

    // Se dispara SOLO al cambiar manualmente el tipo (REGULAR/SPECIAL) estando
    // ya en una fecha. A diferencia de onDateOrTypeChange (que recarga TODO
    // desde lo guardado), acá:
    //  1. Persiste primero lo que había en el modo que se está por ocultar
    //     (para no perderlo).
    //  2. Cambia de modo y carga SOLO lo guardado para el modo recién
    //     mostrado (o lo deja en blanco si nunca se guardó nada ahí).
    // Así nunca "hereda" las asignaciones del otro modo, y no toca el campo
    // `type` del historial (eso solo lo hace copyToDiscord al confirmar).
    onTypeChange() {
      const previousType = this.activeType || (document.getElementById('orbat-type-select').value === 'SPECIAL' ? 'REGULAR' : 'SPECIAL');
      this.saveDataSilent(false, previousType, true);

      this.toggleType();
      this.loadTypeSpecificSelects();

      this.activeType = document.getElementById('orbat-type-select').value;
      this.populateDropdowns();
      this.layoutMosaic();
    },

    getPresentMembersForDate(date) {
      const dayAttendance = AppState.missionsData[date];
      if (!dayAttendance) return [];
      return AppState.globalRoster.filter(m => dayAttendance[m.id] === 'Presente');
    },

    // Los selects del modo oculto (REGULAR/SPECIAL) no cuentan: en el juego
    // nunca coexisten, así que cada modo maneja su propia lista de "ocupados".
    // Las tarjetas de "ambos modos" (Weapons Squad, Recon, etc.) siempre están
    // visibles, así que sí se tienen en cuenta pase lo que pase.
    getVisibleSelects() {
      return Array.from(document.querySelectorAll('.orbat-select')).filter(sel => sel.offsetParent !== null);
    },

    // Selects que le pertenecen a un tipo (REGULAR o SPECIAL): incluye tanto
    // las tarjetas exclusivas de ESE tipo (HQ Platoon/1st-2nd Squad para
    // REGULAR; MSOS/MSOT para SPECIAL) como las tarjetas que siempre están en
    // pantalla (Weapons Squad, MG Team, Sentry AT, Field Art Sentry, Recon
    // Team/Sentry, Armored/Mechanized, Cas/Trans). Estas últimas se muestran
    // en los dos modos, pero cada modo guarda su propia asignación por
    // separado — no comparten valor entre sí. Solo se excluyen las tarjetas
    // exclusivas del OTRO tipo.
    getTypeSpecificSelects(type) {
      const otherCls = type === 'SPECIAL' ? '.mode-regular-only' : '.mode-special-only';
      return Array.from(document.querySelectorAll('.orbat-select')).filter(sel => !sel.closest(otherCls));
    },

    // Carga (o vacía) las casillas del tipo actualmente visible, tomando SOLO
    // lo que esté guardado para ESE tipo en esta fecha — nunca lo que haya
    // quedado en pantalla del otro tipo. Así cambiar de REGULAR a SPECIAL (o
    // viceversa) no "reasigna" gente: si no hay nada guardado para ese modo,
    // las casillas quedan en blanco; si ya había algo guardado, se restaura.
    // Esto aplica también a Weapons Squad/Recon/Cas-Trans/etc., que ahora
    // tienen su propia asignación independiente en cada tipo.
    loadTypeSpecificSelects() {
      const date = document.getElementById('orbat-date').value;
      const activeType = document.getElementById('orbat-type-select').value;
      const savedOrbat = AppState.orbatsData[date] || {};
      const bucket = savedOrbat[activeType] || {};

      this.getTypeSpecificSelects(activeType).forEach(sel => {
        sel.value = bucket[sel.id] !== undefined ? bucket[sel.id] : '';
      });
    },

    populateDropdowns() {
      const date = document.getElementById('orbat-date').value;
      const presentMembers = this.getPresentMembersForDate(date);
      const visibleSelects = this.getVisibleSelects();

      document.querySelectorAll('.orbat-select').forEach(select => {
        const selectedVal = select.value;
        const takenIds = new Set(
          visibleSelects
            .filter(sel => sel !== select && sel.value !== '')
            .map(sel => sel.value)
        );

        select.innerHTML = '<option value="">-- Sin Asignar --</option>';

        if (presentMembers.length === 0) {
          const option = document.createElement('option');
          option.disabled = true;
          option.textContent = "(Sin operativos presentes)";
          select.appendChild(option);
        } else {
          presentMembers
            .filter(m => m.id === selectedVal || !takenIds.has(m.id))
            .forEach(m => {
              const option = document.createElement('option');
              option.value = m.id;
              option.textContent = m.name;
              select.appendChild(option);
            });
        }

        const isValidValue = Array.from(select.options).some(opt => opt.value === selectedVal);
        select.value = isValidValue ? selectedVal : "";
      });
    },

    toggleType() {
      const type = document.getElementById('orbat-type-select').value;
      if (type === 'SPECIAL') {
        document.body.classList.add('mode-special');
      } else {
        document.body.classList.remove('mode-special');
      }
    },

    renderStatusLine() {
      const statusLine = document.getElementById('orbat-status-line');
      if (!statusLine) return;

      const date = document.getElementById('orbat-date').value || 'Sin fecha';
      const activeType = document.getElementById('orbat-type-select')?.value || 'REGULAR';
      const savedOrbat = AppState.orbatsData[date] || {};
      const confirmed = savedOrbat.confirmed !== false;
      const recordType = savedOrbat.type || activeType;

      if (!savedOrbat || Object.keys(savedOrbat).length === 0) {
        statusLine.innerText = `Fecha: ${date} · Tipo: ${activeType} · Estado: Borrador`;
      } else {
        statusLine.innerText = `Fecha: ${date} · Tipo: ${recordType} · Estado: ${confirmed ? 'Confirmado' : 'Borrador'}`;
      }
    },

    // El autoguardado (cada cambio de casilla) sigue persistiendo el borrador
    // para no perder nada si cambiás de fecha o recargás la página, pero ya
    // NO lo marca como "confirmado" — eso solo lo hace copyToDiscord() al
    // apretar "GUARDAR Y COPIAR ORBAT". Así el historial no se llena solo.
    //
    // Guarda SOLO el bucket del tipo actualmente visible (incluye tanto las
    // tarjetas exclusivas de ese tipo como Weapons Squad/Recon/Cas-Trans/etc.,
    // que ahora se guardan por separado en cada tipo). El bucket del otro
    // tipo se preserva tal cual estaba: no se pisa con valores que puedan
    // haber quedado sueltos en el DOM mientras estaba oculto. El campo `type`
    // (el que se muestra en el Historial) solo se actualiza cuando
    // markConfirmed es true.
    saveDataSilent(markConfirmed = false, typeOverride = null, preserveConfirmedState = false) {
      const date = document.getElementById('orbat-date').value;
      if (!date) return;

      const activeType = typeOverride || document.getElementById('orbat-type-select').value;
      const previousEntry = AppState.orbatsData[date] || {};

      const currentOrbat = {
        confirmed: markConfirmed ? true : (preserveConfirmedState ? Boolean(previousEntry.confirmed) : false),
        type: markConfirmed ? activeType : (previousEntry.type || activeType),
        REGULAR: { ...(previousEntry.REGULAR || {}) },
        SPECIAL: { ...(previousEntry.SPECIAL || {}) }
      };

      const visibleSelects = this.getTypeSpecificSelects(activeType);
      const assignments = visibleSelects.reduce((acc, sel) => {
        if (sel.value) acc[sel.id] = sel.value;
        return acc;
      }, {});

      if (markConfirmed || Object.keys(assignments).length > 0 || !previousEntry[activeType] || Object.keys(previousEntry[activeType]).length === 0) {
        visibleSelects.forEach(sel => { currentOrbat[activeType][sel.id] = sel.value; });
      } else {
        currentOrbat[activeType] = { ...(previousEntry[activeType] || {}) };
      }

      AppState.orbatsData[date] = currentOrbat;
      localStorage.setItem('arma3_orbatsData', JSON.stringify(AppState.orbatsData));
      this.renderStatusLine();
    },

    loadForSelectedDate() {
      const date = document.getElementById('orbat-date').value;
      if (!date) return;

      let savedOrbat = AppState.orbatsData[date] || {};

      // Migración A: formato plano antiguo (todo junto, antes de separar por tipo).
      const isOldFlatFormat = !savedOrbat.shared && !savedOrbat.REGULAR && !savedOrbat.SPECIAL &&
        Object.keys(savedOrbat).some(k => k !== 'type' && k !== 'confirmed');

      if (isOldFlatFormat) {
        const migratedOrbat = {
          confirmed: savedOrbat.confirmed !== false,
          type: savedOrbat.type || 'REGULAR',
          REGULAR: {},
          SPECIAL: {}
        };

        const regularIds = new Set(this.getTypeSpecificSelects('REGULAR').map(s => s.id));
        const specialIds = new Set(this.getTypeSpecificSelects('SPECIAL').map(s => s.id));

        Object.keys(savedOrbat).forEach(key => {
          if (key === 'type' || key === 'confirmed') return;
          if (regularIds.has(key)) migratedOrbat.REGULAR[key] = savedOrbat[key];
          if (specialIds.has(key)) migratedOrbat.SPECIAL[key] = savedOrbat[key];
        });

        savedOrbat = migratedOrbat;
        AppState.orbatsData[date] = savedOrbat;
        localStorage.setItem('arma3_orbatsData', JSON.stringify(AppState.orbatsData));
      }
      // Migración B: formato con bucket "shared" separado (versión anterior a
      // esta, donde Weapons Squad/Recon/Cas-Trans/etc. compartían un mismo
      // valor entre REGULAR y SPECIAL). Se usa ese valor como punto de
      // partida para ambos tipos; a partir de ahora cada uno evoluciona
      // por separado.
      else if (savedOrbat.shared) {
        const migratedOrbat = {
          confirmed: savedOrbat.confirmed,
          type: savedOrbat.type,
          REGULAR: { ...savedOrbat.shared, ...(savedOrbat.REGULAR || {}) },
          SPECIAL: { ...savedOrbat.shared, ...(savedOrbat.SPECIAL || {}) }
        };

        savedOrbat = migratedOrbat;
        AppState.orbatsData[date] = savedOrbat;
        localStorage.setItem('arma3_orbatsData', JSON.stringify(AppState.orbatsData));
      }

      const activeType = savedOrbat.type || 'REGULAR';
      document.getElementById('orbat-type-select').value = activeType;
      this.activeType = activeType;
      this.toggleType();

      // Solo se carga el bucket del tipo activo. El otro tipo queda tal cual
      // (en blanco por defecto en el DOM) hasta que el usuario cambie de tipo,
      // momento en el que onTypeChange()/loadTypeSpecificSelects() lo trae
      // fresco desde el guardado — así nunca se mezclan ni se "reasignan"
      // entre REGULAR y SPECIAL, incluyendo Weapons Squad/Recon/Cas-Trans/etc.
      const bucket = savedOrbat[activeType] || {};
      this.getTypeSpecificSelects(activeType).forEach(sel => {
        sel.value = bucket[sel.id] !== undefined ? bucket[sel.id] : "";
      });

      // Compatibilidad con ORBATs guardados antes de la migración a IDs:
      // si un valor no coincide con ningún ID de opción disponible pero sí
      // con un nombre de miembro, lo migramos automáticamente a su ID.
      let migratedNameToId = false;
      document.querySelectorAll('.orbat-select').forEach(sel => {
        if (sel.value === "") return;

        const matchesOptionId = Array.from(sel.options).some(opt => opt.value === sel.value);
        if (!matchesOptionId) {
          const byName = AppState.globalRoster.find(m => m.name === sel.value);
          if (byName) {
            sel.value = byName.id;
            migratedNameToId = true;
          } else {
            sel.value = "";
          }
        }
      });

      if (migratedNameToId) {
        this.saveDataSilent();
      }

      this.renderStatusLine();
    },

    openHistoryModal() {
      const modal = document.getElementById('orbat-history-modal');
      const list = document.getElementById('orbat-history-list');
      list.innerHTML = '';

      const dates = Object.keys(AppState.orbatsData)
        .filter(d => AppState.orbatsData[d].confirmed !== false)
        .sort().reverse();

      const historyCountLine = document.getElementById('orbat-history-count');
      if (historyCountLine) {
        historyCountLine.innerText = `Total ORBATs guardados: ${dates.length}`;
      }

      if (dates.length === 0) {
        list.innerHTML = '<li style="color:var(--text-muted); padding:10px; font-family:var(--font-mono);">No hay ORBATs guardados en el historial.</li>';
      } else {
        dates.forEach(d => {
          const type = AppState.orbatsData[d].type || 'REGULAR';
          const li = document.createElement('li');
          li.className = 'item-row';
          li.innerHTML = `
            <div>
              <strong style="font-family:var(--font-mono); color:var(--accent-bright);">${Utils.escapeHTML(d)}</strong>
              <span style="font-size:0.75rem; color:var(--text-muted); margin-left:8px;">[${type}]</span>
            </div>
            <div class="flex-row">
              <button type="button" class="btn btn-primary btn-sm" onclick="OrbatModule.selectFromHistory('${d}')">Cargar</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="OrbatModule.deleteFromHistory('${d}')">✕</button>
            </div>
          `;
          list.appendChild(li);
        });
      }

      modal.classList.add('open');
    },

    closeHistoryModal() {
      document.getElementById('orbat-history-modal').classList.remove('open');
    },

    selectFromHistory(date) {
      document.getElementById('orbat-date').value = date;
      this.onDateOrTypeChange();
      this.closeHistoryModal();
    },

    deleteFromHistory(date) {
      if (confirm(`¿Eliminar el ORBAT guardado para la fecha ${date}?`)) {
        delete AppState.orbatsData[date];
        localStorage.setItem('arma3_orbatsData', JSON.stringify(AppState.orbatsData));
        this.openHistoryModal();
      }
    },

    // Vacía únicamente las casillas que están en pantalla ahora mismo (modo
    // REGULAR o SPECIAL, según cuál esté activo); el otro modo no se toca.
    //
    // OJO: a propósito NO llama a saveDataSilent() acá. Si lo hiciera,
    // pisaría de inmediato lo que ya está guardado (incluido un ORBAT
    // confirmado en el Historial) con casillas en blanco, y después
    // "Cargar" desde el Historial ya no encontraría nada para restaurar.
    // Al vaciar solo en pantalla, lo guardado queda intacto hasta que
    // vuelvas a asignar gente (autoguardado normal) o confirmes de nuevo.
    clearAllRoles() {
      const visibleSelects = this.getVisibleSelects();
      if (visibleSelects.length === 0) return;

      const alreadyEmpty = visibleSelects.every(sel => sel.value === '');
      if (alreadyEmpty) {
        alert('ℹ️ Las casillas en pantalla ya están vacías, no hay nada que limpiar.');
        return;
      }

      const confirmed = confirm(
        '¿Vaciar todas las casillas del ORBAT que están en pantalla?\n\n' +
        'Esto no borra lo que ya tengas guardado en el Historial, salvo que sigas editando y vuelvas a confirmar el ORBAT.'
      );
      if (!confirmed) return;

      visibleSelects.forEach(sel => { sel.value = ''; });
      this.populateDropdowns();
      this.flashButton('btn-orbat-clear', '✔ ¡LIMPIADO!', 'btn-cleared');
    },

    // Feedback visual reutilizable: cambia el texto del botón, le agrega un
    // pulso de animación y un color de estado por un momento, y lo deshabilita
    // mientras tanto para evitar dobles clics.
    flashButton(buttonId, flashText, flashClass, duration = 1500) {
      const btn = document.getElementById(buttonId);
      if (!btn) return;

      const defaultHTML = btn.innerHTML;
      btn.innerHTML = flashText;
      btn.classList.add(flashClass, 'btn-flash');
      btn.disabled = true;

      setTimeout(() => {
        btn.innerHTML = defaultHTML;
        btn.classList.remove(flashClass, 'btn-flash');
        btn.disabled = false;
      }, duration);
    },

    copyToDiscord() {
      const visibleSelects = this.getVisibleSelects();
      const hasAnyAssignment = visibleSelects.some(sel => sel.value !== '');

      if (!hasAnyAssignment) {
        alert('⚠️ No hay ningún operativo asignado a un rol todavía.\n\nAsigná al menos un rol antes de guardar/copiar el ORBAT.');
        return;
      }

      this.saveDataSilent(true);
      this.flashButton('btn-orbat-save', '✔ ¡GUARDADO!', 'btn-saved');

      const date = document.getElementById('orbat-date').value || 'Sin Fecha';
      const type = document.getElementById('orbat-type-select').value;

      const buildSection = (title, ids) => {
        const activeRoles = ids.map(id => {
          const select = document.getElementById(id);
          if (!select) return null;
          
          const labelElem = select.previousElementSibling;
          const labelText = labelElem ? labelElem.innerText.trim() : 'Rol';
          const selectedId = select.value;
          if (selectedId === '') return null;

          const member = AppState.globalRoster.find(m => m.id === selectedId);
          if (!member) return null;
          
          return { label: labelText, val: member.name };
        }).filter(Boolean);

        if (activeRoles.length === 0) return [];

        let res = [title];
        activeRoles.forEach(item => {
          res.push(`${item.label}\t${item.val}`);
        });
        res.push('');
        return res;
      };

      let bodyLines = [];

      if (type === 'SPECIAL') {
        bodyLines = bodyLines.concat(
          buildSection("MSOS", ['orbat-msos-co', 'orbat-msos-xo', 'orbat-msos-psgt', 'orbat-msos-corpsman']),
          buildSection("MSOT 1", ['orbat-msot1-sql', 'orbat-msot1-tc', 'orbat-msot1-opsnco', 'orbat-msot1-coms']),
          buildSection("Element 1", ['orbat-msot1-e1-tl', 'orbat-msot1-e1-r1', 'orbat-msot1-e1-r2', 'orbat-msot1-e1-r3', 'orbat-msot1-e1-r4']),
          buildSection("Element 2", ['orbat-msot1-e2-tl', 'orbat-msot1-e2-r1', 'orbat-msot1-e2-r2', 'orbat-msot1-e2-r3', 'orbat-msot1-e2-r4']),
          buildSection("MSOT 2", ['orbat-msot2-sql', 'orbat-msot2-tc', 'orbat-msot2-opsnco', 'orbat-msot2-coms']),
          buildSection("Element 1", ['orbat-msot2-e1-tl', 'orbat-msot2-e1-r1', 'orbat-msot2-e1-r2', 'orbat-msot2-e1-r3', 'orbat-msot2-e1-r4']),
          buildSection("Element 2", ['orbat-msot2-e2-tl', 'orbat-msot2-e2-r1', 'orbat-msot2-e2-r2', 'orbat-msot2-e2-r3', 'orbat-msot2-e2-r4'])
        );
      } else {
        bodyLines = bodyLines.concat(
          buildSection("HQ Platoon", ['orbat-hq-co', 'orbat-hq-xo', 'orbat-hq-psgt', 'orbat-hq-corpsman']),
          buildSection("1st Squad", ['orbat-s1-nco1', 'orbat-s1-nco2', 'orbat-s1-nco3']),
          buildSection("Team 1", ['orbat-s1-t1-tl', 'orbat-s1-t1-r1-val', 'orbat-s1-t1-r2-val', 'orbat-s1-t1-r3-val']),
          buildSection("Team 2", ['orbat-s1-t2-tl', 'orbat-s1-t2-r1-val', 'orbat-s1-t2-r2-val', 'orbat-s1-t2-r3-val']),
          buildSection("Team 3 (TOW)", ['orbat-s1-t3-tl', 'orbat-s1-t3-r1-val', 'orbat-s1-t3-r2-val', 'orbat-s1-t3-r3-val']),
          buildSection("2nd Squad", ['orbat-s2-nco1', 'orbat-s2-nco2', 'orbat-s2-nco3']),
          buildSection("Team 1", ['orbat-s2-t1-tl', 'orbat-s2-t1-r1-val', 'orbat-s2-t1-r2-val', 'orbat-s2-t1-r3-val']),
          buildSection("Team 2", ['orbat-s2-t2-tl', 'orbat-s2-t2-r1-val', 'orbat-s2-t2-r2-val', 'orbat-s2-t2-r3-val']),
          buildSection("Team 3 (TOW)", ['orbat-s2-t3-tl', 'orbat-s2-t3-r1-val', 'orbat-s2-t3-r2-val', 'orbat-s2-t3-r3-val'])
        );
      }

      bodyLines = bodyLines.concat(
        buildSection("Weapons Squad", ['orbat-ws-nco1', 'orbat-ws-nco2', 'orbat-ws-nco3']),
        buildSection("MG Team", ['orbat-mg-tl', 'orbat-mg-mg1', 'orbat-mg-mg2']),
        buildSection("Sentry AT", ['orbat-at-tl', 'orbat-at-spec1']),
        buildSection("Field Art Sentry", ['orbat-art-tl', 'orbat-art-g1']),
        buildSection("Recon Team / Sentry", ['orbat-rec-tl', 'orbat-rec-tap', 'orbat-rec-obs', 'orbat-rec-r1-val']),
        buildSection("Armored/Mechanized", ['orbat-arm-tl', 'orbat-arm-c1', 'orbat-arm-c2', 'orbat-arm-c3']),
        buildSection("Cas/Trans", ['orbat-cas-tl', 'orbat-cas-c1', 'orbat-cas-c2', 'orbat-cas-c3'])
      );

      const textHeader = [`=== ORBAT OPERATIVO (${date}) ===`, ""];
      const fullOutput = textHeader.concat(bodyLines).join('\n').trim();

      Utils.copyTextToClipboard(fullOutput).then(() => {
        alert("✔ ORBAT guardado e historial actualizado. Reporte copiado al portapapeles.");
      }).catch(() => {
        alert("❌ Error al copiar al portapapeles. Copia manualmente el ORBAT si es necesario.");
      });
    }
  };

  window.Utils = Utils;
  window.RosterModule = RosterModule;
  window.AttendanceModule = AttendanceModule;
  window.HistoryModule = HistoryModule;
  window.OrbatModule = OrbatModule;

  /**
   * 07. INICIALIZACIÓN AL Cargar el DOM
   */
  document.addEventListener('DOMContentLoaded', () => {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('mission-date').value = today;
    document.getElementById('orbat-date').value = today;

    const inactiveToggle = document.getElementById('toggle-inactive-members');
    if (inactiveToggle) {
      inactiveToggle.checked = RosterModule.showInactiveMembers;
    }

    HistoryModule.restoreHistoryFilters();

    RosterModule.renderGlobalRoster();
    RosterModule.initDragAndDropEvents();
    HistoryModule.updateMemberDropdown();
    AttendanceModule.loadAttendanceForSelectedDate();
    OrbatModule.initEvents();
    OrbatModule.loadForSelectedDate();
    OrbatModule.populateDropdowns();
    OrbatModule.layoutMosaic();
  });
