const express = require('express');
const mysql = require('mysql2/promise');
const { sessionMiddleware, requireAuth, loginRoute, logoutRoute } = require('./auth');

const app = express();
const PORT = 3001;
const pool = require('./db');

const userRoutes = require('./routes/users');
const reportRoutes = require('./routes/reports');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(sessionMiddleware);
///LoginRoute

app.post('/api/login', loginRoute(pool));
app.post('/api/logout', logoutRoute);

app.get('/api/session', requireAuth, (req, res) => {
    res.json({
        success: true,
        user: req.session.user
    });
});
app.use('/api/users', userRoutes);
app.use('/api/reports', reportRoutes);
/////////////////////////////
///pageview CRUD ///////////
app.get('/api/pageview', requireAuth, async (req, res) => {
    try {
        const [rows] = await pool.execute('SELECT * FROM pageview');
        res.status(200).json({
            success: true,
            data: rows
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('DB Error');
    }
});
//GET ONE
app.get('/api/pageview/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);

        const [rows] = await pool.execute(
            'SELECT * FROM pageview WHERE id = ?',
            [id]
        );

        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).send('DB error');
    }
});
// CREATE
app.post('/api/pageview', requireAuth, async (req, res) => {
    try {
        const item = req.body;

        const [result] = await pool.execute(
            'INSERT INTO pageview (payload) VALUES (?)',
            [JSON.stringify(item)]
        );

        res.status(200).json({
            success: true,
            id: result.insertId
        });

    } catch (err) {
        console.error(err);
        res.status(500).send('DB error');
    }
});

// DELETE
app.delete('/api/pageview/:id', requireAuth, async (req, res) => {
    try {
        const id = parseInt(req.params.id);

        await pool.execute(
            'DELETE FROM pageview WHERE id = ?',
            [id]
        );

        res.status(200).send('Deleted');

    } catch (err) {
        console.error(err);
        res.status(500).send('DB error');
    }
});

// UPDATE
app.put('/api/pageview/:id', requireAuth, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const item = req.body;

        await pool.execute(
            'UPDATE pageview SET payload = ? WHERE id = ?',
            [JSON.stringify(item), id]
        );

        res.status(200).json(item);

    } catch (err) {
        console.error(err);
        res.status(500).send('DB error');
    }
});

//HOURLY PAGE ENTERS
app.get('/api/hourly_page_enters', requireAuth, async (req, res) => {
    try {

        const [rows] = await pool.execute(`
            SELECT 
                hours.hour,
                COUNT(p.received_at) AS count
            FROM (
                SELECT 0 AS hour UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3
                UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7
                UNION ALL SELECT 8 UNION ALL SELECT 9 UNION ALL SELECT 10 UNION ALL SELECT 11
                UNION ALL SELECT 12 UNION ALL SELECT 13 UNION ALL SELECT 14 UNION ALL SELECT 15
                UNION ALL SELECT 16 UNION ALL SELECT 17 UNION ALL SELECT 18 UNION ALL SELECT 19
                UNION ALL SELECT 20 UNION ALL SELECT 21 UNION ALL SELECT 22 UNION ALL SELECT 23
            ) AS hours
            LEFT JOIN page_enter p
                ON HOUR(p.received_at) = hours.hour
            GROUP BY hours.hour
            ORDER BY hours.hour
        `);

        res.json({
            success: true,
            data: rows
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({
            success: false,
            error: "Database error"
        });
    }
})


app.get('/api/time_spent_data', requireAuth, async (req, res) => {
    try {

        const [rows] = await pool.execute(`
            SELECT
                buckets.bucket,
                COUNT(p.id) AS count,
                ROUND(
                    COUNT(p.id) * 100.0 / (SELECT COUNT(*) FROM page_exit),
                    2
                ) AS percentage
            FROM (
                SELECT '0-2' AS bucket, 0 AS min_m, 2 AS max_m UNION ALL
                SELECT '2-4', 2, 4 UNION ALL
                SELECT '4-6', 4, 6 UNION ALL
                SELECT '6-8', 6, 8 UNION ALL
                SELECT '8-10', 8, 10 UNION ALL
                SELECT '10-12', 10, 12 UNION ALL
                SELECT '12-14', 12, 14 UNION ALL
                SELECT '14-16', 14, 16 UNION ALL
                SELECT '16-18', 16, 18 UNION ALL
                SELECT '18-20', 18, 20 UNION ALL
                SELECT '20+', 20, NULL
            ) AS buckets
            LEFT JOIN page_exit p
                ON (
                    (buckets.max_m IS NULL AND p.totalTime >= buckets.min_m * 60000)
                    OR
                    (p.totalTime >= buckets.min_m * 60000 AND p.totalTime < buckets.max_m * 60000)
                )
            GROUP BY buckets.bucket, buckets.min_m
            ORDER BY buckets.min_m;
        `);

        res.json({
            success: true,
            data: rows
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({
            success: false,
            error: "Database error"
        });
    }
})
app.listen(PORT, () => {
    console.log(`Reporting server running on port ${PORT}`);
});