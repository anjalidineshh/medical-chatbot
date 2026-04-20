# Academic Spend AI

AI-powered student finance assistant built with React, Vite, Firebase, and Gemini 3 Flash.

[![Status](https://img.shields.io/badge/status-active-success)](https://github.com/anjalidineshh/medical-chatbot)
[![Frontend](https://img.shields.io/badge/frontend-React%20%2B%20Vite-61dafb)](https://react.dev/)
[![AI](https://img.shields.io/badge/AI-Gemini%203%20Flash-4285F4)](https://ai.google.dev/)
[![Backend](https://img.shields.io/badge/backend-Firebase-ffca28)](https://firebase.google.com/)

## Overview

Academic Spend AI helps students track expenses and income using natural language, monitor budget health, and get actionable AI insights.

The app combines:

- Real-time transaction storage with Firebase Firestore
- Google authentication with Firebase Auth
- AI-powered parsing, forecasting, and financial mentoring with Gemini
- A responsive dashboard with visual analytics and activity history

## Core Features

- Natural-language transaction entry
   - Example intent: spent 500 on lunch today
   - AI converts free text into structured records

- Smart categorization and parsing
   - Auto-detects amount, category, date, payment method, income vs expense, recurring flag, and notes

- Budget intelligence
   - Monthly usage tracking
   - Remaining budget and balance indicators
   - Overspending alerts

- Predictive analytics
   - Next-month expense projection with reasoning
   - Periodic AI insights and saving tips

- Interactive history
   - List and calendar views
   - Transaction-level deletion
   - Category breakdown and radar-style visualization

- Personal AI assistant
   - Chat-based financial mentor over your expense data
   - Markdown-rendered responses
   - Voice input support (browser speech recognition)

- User profile controls
   - Monthly budget slider
   - Currency selection
   - Theme preference
   - College details

## Tech Stack

- Frontend: React + TypeScript + Vite
- Styling: Tailwind CSS
- Animations/UI: Motion, Lucide icons
- Charts: Recharts
- AI: Google GenAI SDK with Gemini 3 Flash
- Backend services: Firebase Auth + Firestore
- Data model: User profile + expenses collection per user

## Project Structure

```text
.
|- src/
|  |- App.tsx
|  |- main.tsx
|  |- index.css
|  |- types.ts
|  |- lib/
|  |  |- firebase.ts
|  |  \- utils.ts
|  \- services/
|     \- geminiService.ts
|- firebase-applet-config.json
|- vite.config.ts
\- README.md
```

## How It Works

1. User signs in with Google.
2. App loads or creates a profile in Firestore.
3. Expense/income data is synced in real time.
4. Gemini services power:
    - Structured transaction extraction
    - Spending insights
    - Next-month prediction
    - Chat mentor responses
5. Dashboard visualizes financial behavior and trends.

## Quick Start

### Prerequisites

- Node.js 18+ (recommended latest LTS)
- A Firebase project configured for:
   - Google sign-in
   - Firestore database
- A Gemini API key

### Installation

```bash
npm install
```

### Environment Configuration

Create a file named `.env.local` in the project root with:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### Firebase Configuration

This project reads Firebase settings from:

```text
firebase-applet-config.json
```

Ensure this file exists at the root and contains valid Firebase config for your project and Firestore database ID.

### Run Development Server

```bash
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Security and Privacy Notes

- Never commit real API keys or secrets.
- Restrict Firebase rules before production deployment.
- Use domain allowlists for OAuth and API usage.
- Validate AI-parsed output server-side if you move to a multi-tenant backend architecture.

## Known Scope and Assumptions

- Current app behavior and UI indicate a student expense assistant.
- Repository naming can remain as-is, but product naming in UI and docs should be aligned for clarity.
- AI responses are assistive guidance, not financial advice.

## Roadmap Ideas

- Recurring transaction scheduler
- CSV export/import
- Goal-based savings tracker
- Multi-account support
- Team/family shared budget mode
- Advanced anomaly detection

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit changes with clear messages
4. Open a pull request with testing notes

## License

Add your preferred license file (MIT recommended for open-source projects).

## Acknowledgments

- Firebase for auth and realtime data services
- Google Gemini for LLM capabilities
- React and Vite ecosystem contributors

## Repository

https://github.com/anjalidineshh/medical-chatbot
