# Лидерборд игроков (Game Leaderboard)

Курсовая работа по МДК 09.01 — Проектирование и разработка веб-приложений.

**Тема:** Разработка веб-приложения «Лидерборд игроков»

## Функционал

- Регистрация и вход пользователей (Firebase Auth)
- Просмотр таблицы рекордов
- Добавление рекорда (для авторизованных)
- Поиск по имени игрока
- Фильтр по игре
- Сортировка (по счёту, дате, имени)
- Админ-панель (CRUD: редактирование и удаление любых рекордов)
- Адаптивный дизайн (ПК / планшет / смартфон)
- Деплой на Vercel / Netlify

## Стек

- HTML5 (семантика)
- CSS3 (Flexbox, Grid, media queries)
- JavaScript (ES6+, DOM, async/await)
- Firebase (Firestore + Authentication)

## Быстрый старт

1. Создайте проект в [Firebase Console](https://console.firebase.google.com/)
2. Включите **Authentication → Email/Password**
3. Создайте **Firestore Database** (режим production)
4. Скопируйте конфиг в `js/firebase-config.js`
5. Укажите `ADMIN_EMAIL` (ваш email для админ-доступа)
6. Правила Firestore (пример):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /scores/{docId} {
      allow read: if true;
      allow create: if request.auth != null;
      allow update, delete: if request.auth != null && 
        (request.auth.token.email == "admin@example.com" || 
         resource.data.userId == request.auth.uid);
    }
  }
}
```

7. Откройте `index.html` через Live Server или задеплойте.

## Структура

```
leaderboard-app/
├── index.html
├── admin.html
├── css/style.css
├── js/
│   ├── firebase-config.js
│   ├── script.js
│   └── admin.js
└── README.md
```

## Деплой

- **Vercel / Netlify**: подключите GitHub-репозиторий → Deploy.
- Или `npx serve` для локальной проверки.
