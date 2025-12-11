const { OAuth2Client } = require('google-auth-library');
const dotenv = require('dotenv');

dotenv.config();

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const requireAuth = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({ error: 'No authorization header provided' });
    }

    const token = authHeader.split(' ')[1]; // Bearer <token>

    if (!token) {
        return res.status(401).json({ error: 'No token provided' });
    }

    try {
        const ticket = await client.verifyIdToken({
            idToken: token,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        req.user = payload; // Attach user info to request
        console.log(`Auth Success: ${payload.email}`);
        next();
    } catch (error) {
        console.error('Token verification failed:', error.message);
        console.error('Token start:', token.substring(0, 10));
        console.error('Expected Audience:', process.env.GOOGLE_CLIENT_ID);
        return res.status(401).json({ error: 'Invalid token' });
    }
};

module.exports = { requireAuth };
