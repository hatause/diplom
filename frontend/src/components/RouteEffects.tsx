import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const titles: Record<string, string> = {
  login: 'Войти',
  register: 'Создать аккаунт',
  dashboard: 'Обзор',
  'pc-lab': '3D-практикум',
  subjects: 'Предметы',
  lectures: 'Лекции',
  messages: 'Сообщения',
  schedule: 'Расписание',
  classroom: 'Найти кабинет',
  test: 'Тест',
  history: 'История',
  analytics: 'Аналитика',
  review: 'Повторение',
  achievements: 'Достижения',
  'ai-tutor': 'AI Tutor',
  homework: 'Домашнее задание',
  study: 'Изучение темы',
  term: 'Термины',
  flashcards: 'Карточки',
  quiz: 'Викторина',
  notes: 'Заметки',
  planner: 'Задания и тесты',
  progress: 'Прогресс',
  feynman: 'Метод Фейнмана',
  debate: 'Дебаты',
  profile: 'Профиль',
  teacher: 'Панель преподавателя',
  admin: 'Панель администратора',
};

export function RouteEffects() {
  const { pathname, hash } = useLocation();
  const action = useNavigationType();
  const previous = useRef(pathname);

  useLayoutEffect(() => {
    const title = titles[pathname.split('/')[1]];
    document.title = title ? title + ' — Aituto' : 'Aituto — AI School Companion';
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
      return;
    }
    if (previous.current === pathname) return;
    previous.current = pathname;
    if (action !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' });

    // Move focus after Suspense commits, without replacing the route or its drafts.
    const main = document.querySelector('main');
    if (!main) return;
    const heading = main.querySelector('h1') || main;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const transition = main.animate([{ opacity: 0.65 }, { opacity: 1 }], {
      duration: 220,
      easing: 'ease-out',
    });
    return () => transition.cancel();
  }, [pathname, hash, action]);
  return null;
}
