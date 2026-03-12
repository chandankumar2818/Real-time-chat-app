const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const {
  sendMessage,
  getMessages,
  getSidebarUsers,
  markMessagesSeen,
  clearChat,
  deleteMessage,
  editMessage,
  toggleStar,
} = require('../controllers/messageController');

const router = express.Router();

router.use(authMiddleware);
router.get('/users', getSidebarUsers);
router.get('/:id', getMessages);
router.post('/send/:id', upload.single('file'), sendMessage);
router.put('/mark-seen/:userId', markMessagesSeen);
router.delete('/clear/:userId', clearChat);
router.delete('/:messageId', deleteMessage);
router.put('/edit/:messageId', editMessage);
router.put('/star/:messageId', toggleStar);

module.exports = router;
