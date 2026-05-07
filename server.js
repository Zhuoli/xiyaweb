const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Parse JSON request bodies
app.use(express.json());

// Serve static files from public/
app.use(express.static(path.join(__dirname, 'public')));

// --- API: Game High Scores ---
// In-memory leaderboard (resets on server restart)
let leaderboard = [];

// Get top 10 scores
app.get('/api/scores', (req, res) => {
  res.json(leaderboard.slice(0, 10));
});

// Submit a new score
app.post('/api/scores', (req, res) => {
  const { name, score } = req.body;

  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return res.status(400).json({ error: 'Name is required' });
  }
  if (typeof score !== 'number' || score < 0 || !Number.isFinite(score)) {
    return res.status(400).json({ error: 'Valid score is required' });
  }

  const entry = {
    name: name.trim().slice(0, 20),
    score: Math.floor(score),
    date: new Date().toISOString(),
  };

  leaderboard.push(entry);
  leaderboard.sort((a, b) => b.score - a.score);
  leaderboard = leaderboard.slice(0, 50); // keep top 50

  const rank = leaderboard.findIndex(
    (e) => e.name === entry.name && e.date === entry.date
  ) + 1;

  res.json({ rank, entry });
});

// Start server
app.listen(PORT, () => {
  console.log(`Xiya's World is running at http://localhost:${PORT}`);
});
