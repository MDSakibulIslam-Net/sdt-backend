const express = require('express');
const fs = require('fs').promises;
const cors = require('cors');
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Database ফাইল
const DB_FILE = './database.json';

// ডাটাবেস পড়া
async function readDB() {
    try {
        const data = await fs.readFile(DB_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Database read error:', error);
        return { users: [], results: [], quiz: null };
    }
}

// ডাটাবেস লেখা
async function writeDB(data) {
    try {
        await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (error) {
        console.error('Database write error:', error);
        return false;
    }
}

// ===== API Routes =====

// Root endpoint
app.get('/', (req, res) => {
    res.json({ 
        message: 'SDT Tools Backend Server',
        version: '1.0.0',
        status: 'running',
        endpoints: {
            login: 'POST /api/login',
            register: 'POST /api/register',
            users: 'GET /api/users',
            quiz: 'GET /api/quiz',
            saveResult: 'POST /api/results',
            getResults: 'GET /api/results/:quizId',
            userResult: 'GET /api/results/:userId/:quizId'
        }
    });
});

// ১. Login API
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.json({ 
                success: false, 
                message: 'Username and password required' 
            });
        }
        
        const db = await readDB();
        const user = db.users.find(u => 
            u.username === username && u.password === password
        );
        
        if (user) {
            const { password, ...userWithoutPass } = user;
            res.json({ success: true, user: userWithoutPass });
        } else {
            res.json({ success: false, message: 'Invalid credentials' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ২. Register API
app.post('/api/register', async (req, res) => {
    try {
        const db = await readDB();
        
        // Check if username exists
        if (db.users.find(u => u.username === req.body.username)) {
            return res.json({ success: false, message: 'Username already exists' });
        }
        
        // Check if phone exists
        if (req.body.phone && db.users.find(u => u.phone === req.body.phone)) {
            return res.json({ success: false, message: 'Phone already used' });
        }
        
        const newUser = {
            id: 'user_' + Date.now(),
            username: req.body.username,
            password: req.body.password,
            name: req.body.name,
            phone: req.body.phone || '',
            district: req.body.district || '',
            role: 'user',
            status: 'active',
            createdAt: new Date().toISOString()
        };
        
        db.users.push(newUser);
        await writeDB(db);
        
        res.json({ success: true, message: 'Registration successful' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ৩. Get all users (Admin only)
app.get('/api/users', async (req, res) => {
    try {
        const db = await readDB();
        const users = db.users.map(u => {
            const { password, ...userWithoutPass } = u;
            return userWithoutPass;
        });
        res.json(users);
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ৪. Get active quiz
app.get('/api/quiz', async (req, res) => {
    try {
        const db = await readDB();
        res.json(db.quiz || null);
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ৫. Save quiz result
app.post('/api/results', async (req, res) => {
    try {
        const db = await readDB();
        
        // Check if user already submitted
        const existing = db.results.find(r => 
            r.userId === req.body.userId && 
            r.quizId === req.body.quizId
        );
        
        if (existing) {
            return res.json({ 
                success: false, 
                message: 'You have already submitted this quiz' 
            });
        }
        
        const result = {
            id: 'result_' + Date.now(),
            quizId: req.body.quizId,
            userId: req.body.userId,
            userName: req.body.userName,
            userPhone: req.body.userPhone || '',
            userDistrict: req.body.userDistrict || '',
            score: req.body.score,
            totalQuestions: req.body.totalQuestions,
            correctAnswers: req.body.correctAnswers,
            wrongAnswers: req.body.wrongAnswers,
            percentage: req.body.percentage,
            timeTaken: req.body.timeTaken,
            answers: req.body.answers || {},
            submittedAt: new Date().toISOString()
        };
        
        db.results.push(result);
        await writeDB(db);
        
        res.json({ success: true, result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ৬. Get user's result for a quiz
app.get('/api/results/:userId/:quizId', async (req, res) => {
    try {
        const db = await readDB();
        const result = db.results.find(r => 
            r.userId === req.params.userId && 
            r.quizId === req.params.quizId
        );
        res.json(result || null);
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ৭. Get all results for a quiz (Admin - Leaderboard)
app.get('/api/results/:quizId', async (req, res) => {
    try {
        const db = await readDB();
        const results = db.results
            .filter(r => r.quizId === req.params.quizId)
            .sort((a, b) => b.score - a.score || a.timeTaken - b.timeTaken);
        res.json(results);
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ৮. Update user status (Admin)
app.put('/api/users/:id/status', async (req, res) => {
    try {
        const db = await readDB();
        const userIndex = db.users.findIndex(u => u.id === req.params.id);
        
        if (userIndex === -1) {
            return res.json({ success: false, message: 'User not found' });
        }
        
        db.users[userIndex].status = req.body.status;
        await writeDB(db);
        
        res.json({ success: true, message: 'User status updated' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ৯. Get statistics (Admin Dashboard)
app.get('/api/stats', async (req, res) => {
    try {
        const db = await readDB();
        
        const totalUsers = db.users.filter(u => u.role === 'user').length;
        const totalResults = db.results.length;
        const avgScore = totalResults > 0 
            ? Math.round(db.results.reduce((sum, r) => sum + r.percentage, 0) / totalResults)
            : 0;
        
        res.json({
            totalUsers,
            totalParticipants: totalResults,
            averageScore: avgScore,
            activeQuiz: db.quiz?.quizId || null
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Error handling
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ 
        success: false, 
        message: 'Internal server error' 
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ 
        success: false, 
        message: 'Endpoint not found' 
    });
});

// Server চালু
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 SDT Backend Server running on port ${PORT}`);
    console.log(`📡 API URL: http://localhost:${PORT}`);
});
