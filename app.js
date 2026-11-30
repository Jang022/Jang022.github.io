/**
 * 태그 기반 할 일 관리 위젯 (단순미 & 성능 최적화)
 * 6단계 수정:
 * - 완료 버튼의 [] 제거 -> (할 일 이름   완료)
 * - 완료 버튼 클릭 시 할 일 위에 '성 공'(green) 노출 후 제거
 * - 내부적으로 (id, 할 일 이름, isCompleted) 구조의 태그 데이터 동기화 유지
 */

// 초기 샘플 데이터
const INITIAL_TODOS = [
  {
    id: "sample-1",
    title: "성능 최적화 리팩토링 검토",
    isCompleted: false,
    tags: ["개발", "P0"],
    createdAt: Date.now() - 3600000
  },
  {
    id: "sample-2",
    title: "미니멀 디자인 시스템 컬러 토큰 통일",
    isCompleted: false,
    tags: ["디자인"],
    createdAt: Date.now() - 7200000
  },
  {
    id: "sample-3",
    title: "1단계 데이터 구조 문서화",
    isCompleted: true,
    tags: ["문서", "완료"],
    createdAt: Date.now() - 10800000
  }
];

class TodoApp {
  constructor() {
    this.todoStorageKey = 'minimal_tag_todos_v1';
    this.tagTablesStorageKey = 'minimal_tag_tables_v1';

    this.todos = this.loadTodos();
    this.tagTables = this.loadTagTables();
    this.activeFilterTag = 'all';
    this.activePickerTodoId = null;

    // DOM 캐싱 (반복 쿼리 방지)
    this.todoListEl = document.getElementById('todoList');
    this.todoInputEl = document.getElementById('todoInput');
    this.addBtnEl = document.getElementById('addBtn');
    this.taskCounterEl = document.getElementById('taskCounter');
    this.emptyStateEl = document.getElementById('emptyState');

    // 태그 입력 및 태그 나열 영역
    this.tagListEl = document.getElementById('tagList');
    this.newTagInputEl = document.getElementById('newTagInput');
    this.createTagBtnEl = document.getElementById('createTagBtn');

    this.initEvents();
    this.render();
  }

  // 할 일 목록 로드
  loadTodos() {
    try {
      const data = localStorage.getItem(this.todoStorageKey);
      return data ? JSON.parse(data) : [...INITIAL_TODOS];
    } catch {
      return [...INITIAL_TODOS];
    }
  }

  // 내부 저장용: (id, 할 일 이름, isCompleted) 구조의 태그 테이블 로드
  loadTagTables() {
    try {
      const data = localStorage.getItem(this.tagTablesStorageKey);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.warn('태그 저장소 로드 실패:', e);
    }

    // 기본 태그 테이블 초기화
    const tables = {};
    this.todos.forEach(todo => {
      todo.tags.forEach(tag => {
        const cleanTag = tag.trim();
        if (!cleanTag) return;
        if (!tables[cleanTag]) {
          tables[cleanTag] = [];
        }
        tables[cleanTag].push({
          id: todo.id,
          title: todo.title,
          isCompleted: todo.isCompleted
        });
      });
    });
    return tables;
  }

  saveTodos() {
    try {
      localStorage.setItem(this.todoStorageKey, JSON.stringify(this.todos));
    } catch (e) {
      console.warn('할 일 저장 실패:', e);
    }
  }

  // (id, 할 일 이름, isCompleted) 구조의 태그 테이블을 localStorage에 저장
  saveTagTables() {
    try {
      localStorage.setItem(this.tagTablesStorageKey, JSON.stringify(this.tagTables));
    } catch (e) {
      console.warn('태그 저장 실패:', e);
    }
  }

  // 4단계: 할 일 추가 (순수 텍스트만 등록)
  addTodo() {
    const title = this.todoInputEl.value.trim();
    if (!title) return;

    const newTodo = {
      id: Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      title: title,
      isCompleted: false,
      tags: [],
      createdAt: Date.now()
    };

    this.todos.unshift(newTodo);
    this.saveTodos();

    // 할 일 등록 직후 태그 지정 팝오버 오픈 (시행 시간 최소화)
    this.activePickerTodoId = newTodo.id;

    this.todoInputEl.value = '';
    this.todoInputEl.focus();

    this.render();
  }

  // UI에서 태그를 직접 입력하여 추가
  createTagFromInput() {
    if (!this.newTagInputEl) return;
    const rawTag = this.newTagInputEl.value.trim().replace(/^#+/, '');
    if (!rawTag) return;

    if (!this.tagTables[rawTag]) {
      this.tagTables[rawTag] = [];

      // 기존 할 일 중 해당 태그가 있는 경우 동기화
      this.todos.forEach(todo => {
        if (todo.tags.includes(rawTag)) {
          this.tagTables[rawTag].push({
            id: todo.id,
            title: todo.title,
            isCompleted: todo.isCompleted
          });
        }
      });

      this.saveTagTables();
    }

    this.newTagInputEl.value = '';
    this.newTagInputEl.focus();
    this.render();
  }

  // 4단계: 할 일에 존재하는 태그 지정 및 해제 (토글)
  toggleTagOnTodo(todoId, tagName) {
    const todo = this.todos.find(t => t.id === todoId);
    if (!todo) return;

    const isAlreadyTagged = todo.tags.includes(tagName);

    if (isAlreadyTagged) {
      // 태그 해제
      todo.tags = todo.tags.filter(t => t !== tagName);
      if (this.tagTables[tagName]) {
        this.tagTables[tagName] = this.tagTables[tagName].filter(item => item.id !== todoId);
      }
    } else {
      // 태그 지정
      todo.tags.push(tagName);
      if (!this.tagTables[tagName]) {
        this.tagTables[tagName] = [];
      }
      if (!this.tagTables[tagName].some(item => item.id === todoId)) {
        this.tagTables[tagName].push({
          id: todo.id,
          title: todo.title,
          isCompleted: todo.isCompleted
        });
      }
    }

    this.saveTodos();
    this.saveTagTables();
    this.render();
  }

  // 개별 태그 뱃지에서 x 클릭 시 태그 해제
  removeTagFromTodo(todoId, tagName) {
    const todo = this.todos.find(t => t.id === todoId);
    if (!todo) return;

    todo.tags = todo.tags.filter(t => t !== tagName);
    if (this.tagTables[tagName]) {
      this.tagTables[tagName] = this.tagTables[tagName].filter(item => item.id !== todoId);
    }

    this.saveTodos();
    this.saveTagTables();
    this.render();
  }

  // 태그 자체 삭제 (전역)
  deleteTag(tagName) {
    if (!this.tagTables[tagName]) return;
    delete this.tagTables[tagName];
    this.saveTagTables();

    // 모든 할 일에서 해당 태그 제거
    this.todos.forEach(todo => {
      todo.tags = todo.tags.filter(t => t !== tagName);
    });
    this.saveTodos();

    if (this.activeFilterTag === tagName) {
      this.activeFilterTag = 'all';
    }

    this.render();
  }

  // 5단계: 완료 상태 토글 및 할일 테이블/저장소의 완료여부 수정
  toggleTodo(id) {
    const target = this.todos.find(t => t.id === id);
    if (target) {
      target.isCompleted = !target.isCompleted;
      this.saveTodos();

      // 내부 태그별 데이터 저장소에서도 완료여부 동기화 수정
      Object.keys(this.tagTables).forEach(tag => {
        this.tagTables[tag].forEach(item => {
          if (item.id === id) {
            item.isCompleted = target.isCompleted;
          }
        });
      });
      this.saveTagTables();

      this.renderListOnly();
    }
  }

  // 할 일 삭제 (즉시 삭제)
  deleteTodo(id) {
    this.todos = this.todos.filter(t => t.id !== id);
    this.saveTodos();

    // 태그 저장소에서도 해당 id 삭제
    Object.keys(this.tagTables).forEach(tag => {
      this.tagTables[tag] = this.tagTables[tag].filter(item => item.id !== id);
    });
    this.saveTagTables();

    if (this.activePickerTodoId === id) {
      this.activePickerTodoId = null;
    }

    this.render();
  }

  // 6단계 수정: 완료 버튼 클릭 시 할 일 항목 위에 '성 공'(green) 노출 후 제거
  removeCompletedWithSuccess(itemEl, id) {
    if (!itemEl) {
      this.deleteTodo(id);
      return;
    }

    // 중복 클릭 방지
    if (itemEl.querySelector('.success-overlay')) return;

    // 할 일 항목 위에 '성 공' (green) 노출 오버레이 생성
    const overlay = document.createElement('div');
    overlay.className = 'success-overlay';
    overlay.textContent = '성 공';
    itemEl.appendChild(overlay);

    // 6단계 추가 수정: 1초(1000ms) 동안 노출 후 실제 데이터 제거
    setTimeout(() => {
      this.deleteTodo(id);
    }, 1000);
  }

  // 태그 필터 변경
  setFilter(tag) {
    this.activeFilterTag = tag;
    this.render();
  }

  // 존재하는 모든 고유 태그 목록 집계
  getAllTags() {
    const tagSet = new Set(Object.keys(this.tagTables));
    this.todos.forEach(todo => {
      todo.tags.forEach(t => tagSet.add(t));
    });
    return Array.from(tagSet);
  }

  // 이벤트 리스너 등록
  initEvents() {
    // 1. 할 일 등록 (Enter 키)
    this.todoInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.addTodo();
      }
    });

    this.addBtnEl.addEventListener('click', () => {
      this.addTodo();
    });

    // 2. 태그 입력창 이벤트 (Enter 키 및 추가 버튼)
    if (this.newTagInputEl) {
      this.newTagInputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.createTagFromInput();
        }
      });
    }

    if (this.createTagBtnEl) {
      this.createTagBtnEl.addEventListener('click', () => {
        this.createTagFromInput();
      });
    }

    // 3. 상단 태그 목록 이벤트 (필터 및 삭제)
    if (this.tagListEl) {
      this.tagListEl.addEventListener('click', (e) => {
        const delBtn = e.target.closest('.tag-chip-del');
        if (delBtn) {
          e.stopPropagation();
          const tagToDelete = delBtn.dataset.deleteTag;
          if (tagToDelete) this.deleteTag(tagToDelete);
          return;
        }

        const chip = e.target.closest('.tag-chip');
        if (chip) {
          const tag = chip.dataset.tag;
          if (tag) this.setFilter(tag);
        }
      });
    }

    // 4. 할 일 목록 클릭 이벤트 위임
    this.todoListEl.addEventListener('click', (e) => {
      const itemEl = e.target.closest('.todo-item');
      if (!itemEl) return;
      const id = itemEl.dataset.id;

      // 5단계: 완료 여부 토글 버튼 클릭 (x: red -> check: green)
      if (e.target.closest('.complete-toggle-btn')) {
        this.toggleTodo(id);
        return;
      }

      // 6단계 수정: 완료 버튼 클릭 시 '성 공'(green) 노출 후 제거
      if (e.target.closest('.completed-remove-btn')) {
        this.removeCompletedWithSuccess(itemEl, id);
        return;
      }

      // 일반 할 일 삭제 버튼 (x)
      if (e.target.closest('.delete-btn')) {
        this.deleteTodo(id);
        return;
      }

      // 태그 지정 팝오버 열기/닫기 트리거
      if (e.target.closest('.tag-assign-trigger')) {
        e.stopPropagation();
        this.activePickerTodoId = (this.activePickerTodoId === id) ? null : id;
        this.renderListOnly();
        return;
      }

      // 팝오버 닫기 버튼
      if (e.target.closest('.picker-close')) {
        e.stopPropagation();
        this.activePickerTodoId = null;
        this.renderListOnly();
        return;
      }

      // 팝오버 내부 태그 선택 버튼 클릭 (태그 지정 토글)
      const pickerTagBtn = e.target.closest('.picker-tag-btn');
      if (pickerTagBtn) {
        e.stopPropagation();
        const tagName = pickerTagBtn.dataset.tag;
        if (tagName) {
          this.toggleTagOnTodo(id, tagName);
        }
        return;
      }

      // 할 일에 부착된 태그에서 해제(x) 클릭
      const removeTagBtn = e.target.closest('.tag-remove-x');
      if (removeTagBtn) {
        e.stopPropagation();
        const tagName = removeTagBtn.dataset.tag;
        if (tagName) {
          this.removeTagFromTodo(id, tagName);
        }
        return;
      }

      // 할 일에 부착된 태그 뱃지 클릭 시 필터링
      const tagBadge = e.target.closest('.tag-badge');
      if (tagBadge && !e.target.matches('.tag-remove-x')) {
        const tag = tagBadge.dataset.tag;
        if (tag) this.setFilter(tag);
      }
    });

    // 팝오버 외부 클릭 시 닫기
    document.addEventListener('click', (e) => {
      if (this.activePickerTodoId && !e.target.closest('.todo-tags')) {
        this.activePickerTodoId = null;
        this.renderListOnly();
      }
    });

    // Escape 키 입력 시 팝오버 닫기
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.activePickerTodoId) {
        this.activePickerTodoId = null;
        this.renderListOnly();
      }
    });
  }

  // 전체 렌더링
  render() {
    this.renderTags();
    this.renderListOnly();
  }

  // 상단 태그 이름 목록 나열
  renderTags() {
    if (!this.tagListEl) return;

    const allTags = this.getAllTags();

    if (this.activeFilterTag !== 'all' && !allTags.includes(this.activeFilterTag)) {
      this.activeFilterTag = 'all';
    }

    let html = `
      <button type="button" class="tag-chip ${this.activeFilterTag === 'all' ? 'active' : ''}" data-tag="all">
        전체
      </button>
    `;

    allTags.forEach(tag => {
      const isActive = this.activeFilterTag === tag ? 'active' : '';
      html += `
        <button type="button" class="tag-chip ${isActive}" data-tag="${escapeHtml(tag)}">
          #${escapeHtml(tag)}
          <span class="tag-chip-del" data-delete-tag="${escapeHtml(tag)}" title="태그 삭제" aria-label="태그 삭제">&times;</span>
        </button>
      `;
    });

    this.tagListEl.innerHTML = html;
  }

  // 할 일 목록 렌더링 (6단계 수정: 할 일 이름   완료)
  renderListOnly() {
    const filtered = this.activeFilterTag === 'all' 
      ? this.todos 
      : this.todos.filter(t => t.tags.includes(this.activeFilterTag));

    const activeCount = this.todos.filter(t => !t.isCompleted).length;
    this.taskCounterEl.textContent = `${activeCount}개 남음`;

    if (filtered.length === 0) {
      this.todoListEl.innerHTML = '';
      this.emptyStateEl.style.display = 'block';
      return;
    }

    this.emptyStateEl.style.display = 'none';

    const allExistingTags = this.getAllTags();
    const fragment = document.createDocumentFragment();

    filtered.forEach(todo => {
      const isPickerOpen = this.activePickerTodoId === todo.id;
      const li = document.createElement('li');
      li.className = `todo-item ${todo.isCompleted ? 'completed' : ''} ${isPickerOpen ? 'has-popover' : ''}`;
      li.dataset.id = todo.id;

      // 지정된 태그 뱃지 목록
      const assignedTagsHtml = todo.tags.map(t => `
        <span class="tag-badge" data-tag="${escapeHtml(t)}">
          #${escapeHtml(t)}
          <span class="tag-remove-x" data-action="remove-tag" data-tag="${escapeHtml(t)}" title="태그 해제">&times;</span>
        </span>
      `).join('');

      // 4단계: 존재하는 태그 선택 팝오버 생성
      let pickerHtml = '';

      if (isPickerOpen) {
        let tagButtonsHtml = '';
        if (allExistingTags.length === 0) {
          tagButtonsHtml = `<div class="picker-empty-hint">존재하는 태그가 없습니다.<br>상단에서 태그를 먼저 추가하세요.</div>`;
        } else {
          tagButtonsHtml = allExistingTags.map(tag => {
            const isSelected = todo.tags.includes(tag);
            return `
              <button 
                type="button" 
                class="picker-tag-btn ${isSelected ? 'selected' : ''}" 
                data-action="toggle-tag" 
                data-tag="${escapeHtml(tag)}"
              >
                #${escapeHtml(tag)} ${isSelected ? '✓' : ''}
              </button>
            `;
          }).join('');
        }

        pickerHtml = `
          <div class="tag-picker-popover" role="dialog" aria-label="태그 지정">
            <div class="picker-header">
              <span>존재하는 태그 지정</span>
              <button type="button" class="picker-close" aria-label="닫기">&times;</button>
            </div>
            <div class="picker-tag-list">
              ${tagButtonsHtml}
            </div>
          </div>
        `;
      }

      // 5단계: 완료 여부 버튼 노출 (기본 x: red, 완료시 check: green)
      const completeBtnHtml = todo.isCompleted
        ? `<button type="button" class="complete-toggle-btn completed" aria-label="완료됨 (클릭하여 취소)" title="완료됨">✓</button>`
        : `<button type="button" class="complete-toggle-btn incomplete" aria-label="미완료 (클릭하여 완료)" title="미완료">✕</button>`;

      // 6단계 수정: (할 일 이름   완료) 형태 ([]제거) 및 완료된 일 제거 버튼
      const completedActionHtml = todo.isCompleted
        ? `<button type="button" class="completed-remove-btn" title="완료된 일 제거">완료</button>`
        : '';

      li.innerHTML = `
        ${completeBtnHtml}
        <div class="todo-content">
          <div class="todo-title-row">
            <span class="todo-title">${escapeHtml(todo.title)}</span>
            ${completedActionHtml}
          </div>
          <div class="todo-tags">
            ${assignedTagsHtml}
            <button type="button" class="tag-assign-trigger ${isPickerOpen ? 'active' : ''}" title="존재하는 태그 지정">
              + 태그
            </button>
            ${pickerHtml}
          </div>
        </div>
        <button type="button" class="delete-btn" aria-label="삭제" title="삭제">&times;</button>
      `;

      fragment.appendChild(li);
    });

    this.todoListEl.innerHTML = '';
    this.todoListEl.appendChild(fragment);
  }
}

// XSS 방지용 유틸
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// 앱 시작
document.addEventListener('DOMContentLoaded', () => {
  new TodoApp();
});
