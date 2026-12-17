const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.static('public'));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Homepage
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/views/index.html');
});

// Exercise schema
const exerciseSchema = new mongoose.Schema({
  description: {
    type: String,
    required: true
  },
  duration: {
    type: Number,
    required: true
  },
  date: {
    type: Date,
    default: Date.now
  }
});

// User schema
const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true
  },
  log: [exerciseSchema]
});

const User = mongoose.model('User', userSchema);


// Create a new user
app.post('/api/users', async (req, res) => {
  try {
    const user = new User({
      username: req.body.username
    });

    const savedUser = await user.save();

    res.json({
      username: savedUser.username,
      _id: savedUser._id
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    res.status(400).json({ error: err.message });
  }
});


// Get all users
app.get('/api/users', async (req, res) => {
  try {
    const users = await User.find({}, 'username');

    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// Add an exercise to a user
app.post('/api/users/:_id/exercises', async (req, res) => {
  try {
    const user = await User.findById(req.params._id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const exerciseDate = req.body.date
      ? new Date(req.body.date)
      : new Date();

    const duration = Number(req.body.duration);

    if (
      !req.body.description ||
      !Number.isFinite(duration) ||
      duration <= 0 ||
      isNaN(exerciseDate.getTime())
    ) {
      return res.status(400).json({ error: 'Invalid exercise data' });
    }

    user.log.push({
      description: req.body.description,
      duration: duration,
      date: exerciseDate
    });

    await user.save();

    const exercise = user.log[user.log.length - 1];

    res.json({
      username: user.username,
      description: exercise.description,
      duration: exercise.duration,
      date: exercise.date.toDateString(),
      _id: user._id
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});


// Get a user's exercise log
app.get('/api/users/:_id/logs', async (req, res) => {
  try {
    const user = await User.findById(req.params._id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    let log = user.log;

    // Filter by starting date
    if (req.query.from) {
      const from = new Date(req.query.from);

      if (isNaN(from.getTime())) {
        return res.status(400).json({ error: 'Invalid from date' });
      }

      log = log.filter(exercise => exercise.date >= from);
    }

    // Filter by ending date
    if (req.query.to) {
      const to = new Date(req.query.to);

      if (isNaN(to.getTime())) {
        return res.status(400).json({ error: 'Invalid to date' });
      }

      to.setHours(23, 59, 59, 999);
      log = log.filter(exercise => exercise.date <= to);
    }

    // Apply limit
    if (req.query.limit !== undefined) {
      const limit = Number(req.query.limit);

      if (!Number.isInteger(limit) || limit < 0) {
        return res.status(400).json({ error: 'Invalid limit' });
      }

      log = log.slice(0, limit);
    }

    res.json({
      _id: user._id,
      username: user.username,
      count: log.length,
      log: log.map(exercise => ({
        description: exercise.description,
        duration: exercise.duration,
        date: exercise.date.toDateString()
      }))
    });

  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});


// Connect to MongoDB and start server
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected successfully!');

    app.listen(port, () => {
      console.log('Your app is listening on port ' + port);
    });
  })
  .catch(err => {
    console.error('MongoDB connection failed:', err.message);
  });
