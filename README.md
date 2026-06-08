# Full Stack Developer Portfolio - Mohit Kumar Sharma

A production-ready full stack portfolio website built with React (Vite), Tailwind CSS v4, React Router, Framer Motion, and a Node.js + Express + MongoDB backend contact API.

## Tech Stack

- Frontend: React.js (Vite), Tailwind CSS, React Router, Framer Motion, React Icons
- Backend: Node.js, Express.js, MongoDB (Mongoose), dotenv, CORS
- Deployment: Vercel (frontend), Render/Railway/Node host for backend

## Project Structure

```text
port2/
  frontend/
    public/
    src/
      components/
      data/
      pages/
      App.jsx
      main.jsx
      index.css
    .env.example
    index.html
    package.json
    vite.config.js
  backend/
    src/
      config/
      controllers/
      middleware/
      models/
      routes/
      validators/
    .env.example
    package.json
    server.js
  .gitignore
  README.md
```

## Features Implemented

- Professional hero, about, skills, projects, resume, and contact sections
- Glassmorphism UI with custom color tokens and clean typography
- Dark/Light mode toggle with localStorage persistence
- Responsive layout for mobile, tablet, and desktop
- Framer Motion animations and entry transitions
- Smooth scrolling and scroll-to-top button
- Loading animation
- Animated skill progress bars
- Project filtering by category
- Contact form validation with success/error messaging
- SEO-friendly meta tags and Open Graph tags
- Favicon + OG image support
- Express contact API with MongoDB storage

## Installation

### 1) Clone and enter project

```bash
git clone <your-repo-url>
cd port2
```

### 2) Frontend setup

```bash
cd frontend
npm install
cp .env.example .env
# Edit .env if needed
```

### 3) Backend setup

```bash
cd ../backend
npm install
cp .env.example .env
# Add your MongoDB URI in backend/.env
```

## Run Locally

### Terminal 1 - Backend

```bash
cd backend
npm run dev
```

### Terminal 2 - Frontend

```bash
cd frontend
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000

## Build for Production

```bash
cd frontend
npm run build
```

```bash
cd backend
npm start
```

## Environment Variables

### frontend/.env

```env
VITE_API_BASE_URL=http://localhost:5000
```

### backend/.env

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
CLIENT_URL=http://localhost:5173
```

## Deployment Instructions (Vercel)

### Frontend on Vercel

1. Push repository to GitHub.
2. Go to Vercel and import the repository.
3. Set root directory to `frontend`.
4. Build command: `npm run build`
5. Output directory: `dist`
6. Add environment variable:
   - `VITE_API_BASE_URL=https://your-backend-domain.com`
7. Deploy.

### Backend deployment (Render/Railway or Node host)

1. Deploy `backend` as a Node service.
2. Set start command: `npm start`
3. Add environment variables: `PORT`, `MONGODB_URI`, `CLIENT_URL`.
4. Update frontend `VITE_API_BASE_URL` with deployed backend URL.

## GitHub Repository Setup Instructions

1. Create a new repository on GitHub.
2. Initialize git and push:

```bash
git init
git add .
git commit -m "Initial full stack portfolio website"
git branch -M main
git remote add origin <your-repo-url>
git push -u origin main
```

3. Add a good repository description and topics:
   - `portfolio`, `react`, `nodejs`, `express`, `mongodb`, `tailwindcss`

## Customization Checklist

- Replace placeholder profile image and resume file.
- Update `src/data/portfolio.js` links for GitHub, LinkedIn, live demos.
- Personalize About text and education details as needed.
- Optionally add real project screenshots in `frontend/public`.

## License

This project is provided for personal portfolio use.
