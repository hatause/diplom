import { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { errorText } from '@/api/companion';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { Shield, Users, BookOpen, BarChart3, FileText, GraduationCap, Plus, Calendar } from 'lucide-react';
import { ErrorNotice } from '@/components/CompanionUI';
import { ScheduleManager } from '@/components/ScheduleManager';

interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'ADMIN' | 'TEACHER' | 'STUDENT';
  isActive: boolean;
  studentProfile?: { group?: { name: string } | null } | null;
}
interface Group {
  id: string;
  name: string;
  code: string;
  _count?: { students: number };
}
interface Subject {
  id: string;
  name: string;
  code: string;
  description?: string;
  teacher?: Pick<AdminUser, 'firstName' | 'lastName'> | null;
}
type Stats = Record<
  'userCount' | 'studentCount' | 'teacherCount' | 'subjectCount' | 'testCount' | 'attemptCount',
  number
>;
interface UserPage {
  users: AdminUser[];
  pagination: { pages: number; total: number };
}

async function listUsers(signal: AbortSignal, page: number, limit: number, search = '', role?: string) {
  const response = await api.get<{ data: UserPage }>('/admin/users', {
    params: { page, limit, search, role },
    signal,
  });
  return response.data.data;
}

async function listTeachers(signal: AbortSignal) {
  const result = await listUsers(signal, 1, 100, '', 'TEACHER');
  const teachers = [...result.users];
  for (let page = 2; page <= result.pagination.pages; page++) {
    teachers.push(...(await listUsers(signal, page, 100, '', 'TEACHER')).users);
  }
  return teachers;
}

export function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [stats, setStats] = useState<Stats | null>(null);
  const [usersList, setUsersList] = useState<AdminUser[]>([]);
  const [groupsList, setGroupsList] = useState<Group[]>([]);
  const [subjectsList, setSubjectsList] = useState<Subject[]>([]);
  const [version, setVersion] = useState(0);
  const fetchData = () => setVersion((v) => v + 1);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      setLoading(true);
      setError('');
      try {
        if (activeTab === 'dashboard') {
          const [summary, latest] = await Promise.all([
            api.get('/admin/dashboard', { signal }),
            listUsers(signal, 1, 5),
          ]);
          if (!signal.aborted) {
            setStats(summary.data.data);
            setUsersList(latest.users);
          }
        } else if (activeTab === 'users') {
          const result = await api.get('/admin/groups', { signal });
          if (!signal.aborted) setGroupsList(result.data.data);
        } else if (activeTab === 'groups' || activeTab === 'subjects') {
          const [result, teachers] = await Promise.all([
            api.get('/admin/' + activeTab, { signal }),
            listTeachers(signal),
          ]);
          if (!signal.aborted) {
            if (activeTab === 'groups') setGroupsList(result.data.data);
            else setSubjectsList(result.data.data);
            setUsersList(teachers);
          }
        }
      } catch (e) {
        if (!signal.aborted) setError(errorText(e));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [activeTab, version]);

  const tabs = [
    { id: 'dashboard', label: 'Обзор', icon: BarChart3 },
    { id: 'users', label: 'Пользователи', icon: Users },
    { id: 'groups', label: 'Группы', icon: GraduationCap },
    { id: 'subjects', label: 'Предметы', icon: BookOpen },
    { id: 'schedule', label: 'Расписание', icon: Calendar },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h1
          className="text-xl sm:text-2xl font-bold flex items-center gap-2"
          style={{ color: 'var(--text-primary)' }}
        >
          <Shield size={28} style={{ color: '#EF4444' }} /> Панель Администратора
        </h1>
        <button disabled={loading} onClick={fetchData} className="btn-secondary text-sm px-3 py-1">
          Обновить данные
        </button>
      </div>

      <div
        className="flex gap-2 overflow-x-auto pb-2 border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            aria-pressed={activeTab === t.id}
            onClick={() => {
              if (activeTab !== t.id) {
                setLoading(true);
                setActiveTab(t.id);
              }
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              activeTab === t.id ? 'bg-[var(--primary)] text-white shadow-lg' : 'hover:bg-[var(--bg-card)]'
            }`}
            style={{ color: activeTab !== t.id ? 'var(--text-secondary)' : undefined }}
          >
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="skeleton h-32" role="status" aria-label="Загрузка данных" />
      ) : error ? (
        <ErrorNotice message={error} retry={fetchData} />
      ) : (
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === 'dashboard' && stats && <DashboardTab stats={stats} users={usersList.slice(0, 5)} />}
          {activeTab === 'users' && <UsersTab groups={groupsList} onRefresh={fetchData} />}
          {activeTab === 'groups' && (
            <GroupsTab groups={groupsList} users={usersList} onRefresh={fetchData} />
          )}
          {activeTab === 'subjects' && (
            <SubjectsTab subjects={subjectsList} users={usersList} onRefresh={fetchData} />
          )}
          {activeTab === 'schedule' && <ScheduleManager embedded />}
        </motion.div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Tabs Components
// ─────────────────────────────────────────────────────────────────

function DashboardTab({ stats, users }: { stats: Stats; users: AdminUser[] }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Пользователей', value: stats?.userCount || 0, icon: Users, color: '#10B981' },
          { label: 'Студентов', value: stats?.studentCount || 0, icon: GraduationCap, color: '#6366F1' },
          { label: 'Преподавателей', value: stats?.teacherCount || 0, icon: BookOpen, color: '#F59E0B' },
          { label: 'Предметов', value: stats?.subjectCount || 0, icon: BookOpen, color: '#8B5CF6' },
          { label: 'Тестов', value: stats?.testCount || 0, icon: FileText, color: '#EC4899' },
          { label: 'Попыток', value: stats?.attemptCount || 0, icon: BarChart3, color: '#14B8A6' },
        ].map((stat) => (
          <div key={stat.label} className="glass-card p-4">
            <stat.icon size={18} style={{ color: stat.color }} className="mb-2" />
            <p className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {stat.value}
            </p>
            <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <div className="glass-card p-6">
        <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
          Последние пользователи
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ color: 'var(--text-tertiary)' }}>
                <th className="text-left py-2 px-3">Имя</th>
                <th className="text-left py-2 px-3">Email</th>
                <th className="text-left py-2 px-3">Роль</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="py-3 px-3 font-medium" style={{ color: 'var(--text-primary)' }}>
                    {u.firstName} {u.lastName}
                  </td>
                  <td className="py-3 px-3" style={{ color: 'var(--text-secondary)' }}>
                    {u.email}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={{
                        background:
                          u.role === 'ADMIN' ? '#EF444420' : u.role === 'TEACHER' ? '#F59E0B20' : '#10B98120',
                        color: u.role === 'ADMIN' ? '#EF4444' : u.role === 'TEACHER' ? '#F59E0B' : '#10B981',
                      }}
                    >
                      {u.role}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function UsersTab({ groups, onRefresh }: { groups: Group[]; onRefresh: () => void }) {
  const [result, setResult] = useState<UserPage | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setResult(null);
    const timer = setTimeout(
      async () => {
        try {
          const data = await listUsers(controller.signal, page, 100, search.trim());
          if (!controller.signal.aborted) setResult(data);
        } catch (reason) {
          if (!controller.signal.aborted) setError(errorText(reason));
        }
      },
      search ? 220 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [page, search, retry]);
  const users = result?.users ?? [];
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    role: 'STUDENT',
    groupId: '',
  });

  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await api.post('/admin/users', form);
      setForm({ firstName: '', lastName: '', email: '', password: '', role: 'STUDENT', groupId: '' });
      onRefresh();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="md:col-span-1 glass-card p-6 h-fit">
        <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
          <Plus size={18} /> Новый пользователь
        </h3>
        <form onSubmit={submit}>
          <fieldset disabled={saving} className="space-y-4 min-w-0">
            <legend className="sr-only">Новый пользователь</legend>
            <input
              className="input-field w-full"
              placeholder="Имя"
              required
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            />
            <input
              className="input-field w-full"
              placeholder="Фамилия"
              required
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            />
            <input
              className="input-field w-full"
              type="email"
              placeholder="Email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <input
              className="input-field w-full"
              type="password"
              placeholder="Пароль (минимум 8 символов)"
              minLength={8}
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <select
              className="input-field w-full"
              aria-label="Роль"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="STUDENT">Студент</option>
              <option value="TEACHER">Преподаватель</option>
              <option value="ADMIN">Админ</option>
            </select>
            {form.role === 'STUDENT' && (
              <select
                className="input-field w-full"
                aria-label="Группа"
                value={form.groupId}
                onChange={(e) => setForm({ ...form, groupId: e.target.value })}
              >
                <option value="">Без группы</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}
            <button className="btn-primary w-full">Создать</button>
          </fieldset>
        </form>
      </div>
      <div className="md:col-span-2 glass-card p-6">
        <h3 className="text-lg font-bold mb-4">Все пользователи ({result?.pagination.total ?? '…'})</h3>
        <input
          className="input-field w-full mb-4"
          type="search"
          placeholder="Поиск по имени или email"
          aria-label="Поиск по имени или email"
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
        />
        {error && <ErrorNotice message={error} retry={() => setRetry((v) => v + 1)} />}
        {result && result.pagination.pages > 1 && (
          <div className="row wrap mb-4">
            <button className="button secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
              Назад
            </button>
            <span>
              {page} / {result.pagination.pages}
            </span>
            <button
              className="button secondary"
              disabled={page >= result.pagination.pages}
              onClick={() => setPage(page + 1)}
            >
              Далее
            </button>
          </div>
        )}
        {result && !users.length && <p role="status">Пользователи не найдены</p>}
        <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ color: 'var(--text-tertiary)' }}>
                <th className="text-left py-2 px-2">ФИО</th>
                <th className="text-left py-2 px-2">Email</th>
                <th className="text-left py-2 px-2">Роль</th>
                <th className="text-left py-2 px-2">Группа</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="py-2 px-2" style={{ color: 'var(--text-primary)' }}>
                    {u.firstName} {u.lastName}
                  </td>
                  <td className="py-2 px-2" style={{ color: 'var(--text-secondary)' }}>
                    {u.email}
                  </td>
                  <td className="py-2 px-2 text-xs">{u.role}</td>
                  <td className="py-2 px-2 text-xs text-[var(--text-tertiary)]">
                    {u.studentProfile?.group?.name || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function GroupsTab({
  groups,
  users,
  onRefresh,
}: {
  groups: Group[];
  users: AdminUser[];
  onRefresh: () => void;
}) {
  const [form, setForm] = useState({ name: '', code: '' });
  const [assignForm, setAssignForm] = useState({ groupId: '', teacherId: '' });
  const [creating, setCreating] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const teachers = users.filter((u) => u.role === 'TEACHER' && u.isActive);

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      await api.post('/admin/groups', form);
      setForm({ name: '', code: '' });
      onRefresh();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setCreating(false);
    }
  };

  const assignTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (assigning || !assignForm.groupId || !assignForm.teacherId) return;
    setAssigning(true);
    try {
      await api.post(`/admin/groups/${assignForm.groupId}/teachers`, { teacherId: assignForm.teacherId });
      setAssignForm({ groupId: '', teacherId: '' });
      onRefresh();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="space-y-6">
        <div className="glass-card p-6">
          <h3 className="text-lg font-bold mb-4">Новая группа</h3>
          <form onSubmit={createGroup}>
            <fieldset disabled={creating} className="space-y-4 min-w-0">
              <legend className="sr-only">Новая группа</legend>
              <input
                className="input-field w-full"
                placeholder="Название (ПИ-20)"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <input
                className="input-field w-full"
                placeholder="Код (PI-20)"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
              <button className="btn-primary w-full">Создать</button>
            </fieldset>
          </form>
        </div>

        <div className="glass-card p-6">
          <h3 className="text-lg font-bold mb-4">Назначить преподавателя</h3>
          <form onSubmit={assignTeacher}>
            <fieldset disabled={assigning} className="space-y-4 min-w-0">
              <legend className="sr-only">Назначение преподавателя</legend>
              <select
                className="input-field w-full"
                required
                aria-label="Группа"
                value={assignForm.groupId}
                onChange={(e) => setAssignForm({ ...assignForm, groupId: e.target.value })}
              >
                <option value="">Выберите группу...</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <select
                className="input-field w-full"
                required
                aria-label="Преподаватель"
                value={assignForm.teacherId}
                onChange={(e) => setAssignForm({ ...assignForm, teacherId: e.target.value })}
              >
                <option value="">Выберите преподавателя...</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.firstName} {t.lastName}
                  </option>
                ))}
              </select>
              <button className="btn-primary w-full">Назначить</button>
            </fieldset>
          </form>
        </div>
      </div>

      <div className="glass-card p-6">
        <h3 className="text-lg font-bold mb-4">Список групп</h3>
        <ul className="space-y-2">
          {groups.map((g) => (
            <li key={g.id} className="p-3 rounded-xl border" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-bold" style={{ color: 'var(--text-primary)' }}>
                {g.name} <span className="text-xs font-normal text-[var(--text-tertiary)]">({g.code})</span>
              </div>
              <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                Студентов: {g._count?.students || 0}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SubjectsTab({
  subjects,
  users,
  onRefresh,
}: {
  subjects: Subject[];
  users: AdminUser[];
  onRefresh: () => void;
}) {
  const [form, setForm] = useState({ name: '', code: '', description: '', teacherId: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const teachers = users.filter((u) => u.role === 'TEACHER' && u.isActive);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      await api.post('/admin/subjects', {
        ...form,
        name: form.name.trim(),
        code: form.code.trim(),
        teacherId: form.teacherId || null,
      });
      setForm({ name: '', code: '', description: '', teacherId: '' });
      toast.success('Предмет создан');
      onRefresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="md:col-span-1 glass-card p-6 h-fit">
        <h3 className="text-lg font-bold mb-4">Новый предмет</h3>
        <form onSubmit={submit}>
          <fieldset disabled={saving} className="space-y-4 min-w-0">
            <legend className="sr-only">Новый предмет</legend>
            {error && (
              <p role="alert" style={{ color: 'var(--error)' }}>
                {error}
              </p>
            )}
            <input
              className="input-field w-full"
              placeholder="Название"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <input
              className="input-field w-full"
              placeholder="Код (CS-101)"
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
            <textarea
              className="input-field w-full"
              placeholder="Описание"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <select
              className="input-field w-full"
              aria-label="Преподаватель"
              value={form.teacherId}
              onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
            >
              <option value="">Без преподавателя (Общий)</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.firstName} {t.lastName}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-primary w-full" disabled={saving}>
              {saving ? 'Создание…' : 'Создать'}
            </button>
          </fieldset>
        </form>
      </div>
      <div className="md:col-span-2 glass-card p-6">
        <h3 className="text-lg font-bold mb-4">База предметов</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {subjects.map((s) => (
            <div
              key={s.id}
              className="p-4 rounded-xl border"
              style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-card)' }}
            >
              <h4 className="font-bold" style={{ color: 'var(--text-primary)' }}>
                {s.name}
              </h4>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                {s.description}
              </p>
              <div className="text-xs mt-2" style={{ color: 'var(--text-tertiary)' }}>
                Код: {s.code} <br />
                Преподаватель: {s.teacher ? `${s.teacher.firstName} ${s.teacher.lastName}` : 'Нет'}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
