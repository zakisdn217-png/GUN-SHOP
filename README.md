# Local Gun Shop Website

This is a fully functional gun shop website with Google OAuth login, user registration, and responsive design.

## Features

- Google OAuth login
- User registration and login system
- Session management
- Responsive frontend
- Clean structure

## Setup

1. Install dependencies:
   ```
   npm install
   ```

2. Set up environment variables in `.env`:
   - `MONGODB_URI`: Your MongoDB connection string
   - `GOOGLE_CLIENT_ID`: Google OAuth client ID
   - `GOOGLE_CLIENT_SECRET`: Google OAuth client secret
   - `SESSION_SECRET`: Secret for session encryption
   - `PORT`: Port to run the server (default 3000)

3. Run the server:
   ```
   npm start
   ```

4. Open `http://localhost:3000` in your browser.

## Production

To run in production, set `NODE_ENV=production` and use a process manager like PM2.
   - Create a new project or select existing.
   - Enable Google+ API.
   - Create OAuth 2.0 credentials.
   - Set authorized redirect URI to: `http://localhost:3000/auth/google/callback`
   - Update `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`.

4. Update `.env` file with your values.

5. Run the server:
   ```
   npm start
   ```

6. Open `http://localhost:3000` in your browser.

## Features

- Google OAuth login
- User registration and login
- User accounts stored in MongoDB
- Static file serving from js4card.com (customize as needed)

## Notes

- The frontend is copied from js4card.com. You may need to customize the content for your Gun Shop.
- Ensure compliance with local laws regarding gun sales.