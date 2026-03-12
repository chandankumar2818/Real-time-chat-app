const User = require('../models/User');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');

const updateProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const { username } = req.body;
    const nextUsername = (username || '').trim();

    if (nextUsername.length < 3) {
      return res
        .status(400)
        .json({ message: 'Username must be at least 3 characters' });
    }

    const existingUser = await User.findOne({
      username: nextUsername,
      _id: { $ne: userId },
    });

    if (existingUser) {
      return res.status(400).json({ message: 'Username already taken' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { username: nextUsername },
      { new: true }
    ).select('-password');

    return res.status(200).json(updatedUser);
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

const deleteAccount = async (req, res) => {
  try {
    const userId = req.user._id;

    await Message.deleteMany({
      $or: [{ senderId: userId }, { receiverId: userId }],
    });
    await Conversation.deleteMany({ participants: userId });
    await User.findByIdAndDelete(userId);

    return res.status(200).json({ message: 'Account deleted' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { updateProfile, deleteAccount };
