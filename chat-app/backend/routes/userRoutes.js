const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { updateProfile, deleteAccount } = require('../controllers/userController');

const router = express.Router();

router.put('/update-profile', authMiddleware, updateProfile);
router.delete('/delete-account', authMiddleware, deleteAccount);

module.exports = router;
