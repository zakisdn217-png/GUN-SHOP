require('dotenv').config();
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const helmet = require('helmet');
const cors = require('cors');
const path = require('path');
const MongoStore = require('connect-mongo');

const app = express();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/gunshop', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log('MongoDB connected'))
  .catch(err => console.log(err));

// User Schema
const userSchema = new mongoose.Schema({
  googleId: String,
  name: String,
  email: String,
  password: String,
  balance: { type: Number, default: 0 },
  avatar: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

// Passport setup
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.CALLBACK_URL || "http://localhost:3000/auth/google/callback"
  },
  async (accessToken, refreshToken, profile, done) => {
    try {
      let user = await User.findOne({ googleId: profile.id });
      if (user) {
        // تحديث الصورة في كل مرة
        user.avatar = profile.photos[0]?.value || '';
        await user.save();
        return done(null, user);
      } else {
        user = new User({
          googleId: profile.id,
          name: profile.displayName,
          email: profile.emails[0].value,
          avatar: profile.photos[0]?.value || ''
        });
        await user.save();
        return done(null, user);
      }
    } catch (err) {
      return done(err, null);
    }
  }
));

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// Middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'secret',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI }),
  cookie: { maxAge: 7 * 24 * 60 * 60 * 1000 }
}));
app.use(passport.initialize());
app.use(passport.session());

// Serve static files
app.use(express.static(path.join(__dirname, 'js4card.com')));

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'js4card.com', 'index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'js4card.com', 'login.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'js4card.com', 'register.html'));
});

// صفحة الحساب الشخصي
app.get('/profile', (req, res) => {
  if (!req.isAuthenticated()) {
    return res.redirect('/login');
  }
  res.sendFile(path.join(__dirname, 'js4card.com', 'profile.html'));
});

// Google OAuth routes
app.get('/auth/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

app.get('/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/login' }),
  (req, res) => {
    res.redirect('/profile');
  }
);

// Logout
app.get('/logout', (req, res) => {
  req.logout((err) => {
    if (err) { return res.redirect('/'); }
    res.redirect('/');
  });
});

// API - بيانات المستخدم الحالي
app.get('/api/user', (req, res) => {
  if (req.isAuthenticated()) {
    res.json({
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        balance: req.user.balance,
        avatar: req.user.avatar,
        createdAt: req.user.createdAt
      }
    });
  } else {
    res.json({ user: null });
  }
});

// تسجيل الدخول العادي
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ email: username });
    if (!user || !user.password) {
      return res.redirect('/login?error=بيانات غير صحيحة');
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.redirect('/login?error=بيانات غير صحيحة');
    }
    req.login(user, (err) => {
      if (err) { return res.redirect('/login?error=خطأ في الخادم'); }
      return res.redirect('/profile');
    });
  } catch (err) {
    res.redirect('/login?error=خطأ في الخادم');
  }
});

// التسجيل
app.post('/register', async (req, res) => {
  const { first_name, last_name, username, email, password } = req.body;
  try {
    let user = await User.findOne({ email });
    if (user) {
      return res.redirect('/register?error=المستخدم موجود مسبقاً');
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    user = new User({
      name: `${first_name} ${last_name}`,
      email,
      password: hashedPassword
    });
    await user.save();
    req.login(user, (err) => {
      if (err) { return res.redirect('/login'); }
      return res.redirect('/profile');
    });
  } catch (err) {
    res.redirect('/register?error=خطأ في الخادم');
  }
});

app.use((req, res) => {
  res.redirect('/');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});