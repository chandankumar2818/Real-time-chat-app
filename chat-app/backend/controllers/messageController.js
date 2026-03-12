const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const { io, getReceiverSocketId } = require('../socket/socket');

const getAuthUserId = (req) => req.user?._id || req.user?.id;

const sendMessage = async (req, res) => {
  try {
    const senderId = getAuthUserId(req);
    const receiverId = req.params.id;
    const { message = '', replyTo = null } = req.body;
    const normalizedMessage = message.trim();
    const uploadedFile = req.file;

    if (!senderId || !receiverId || (!normalizedMessage && !uploadedFile)) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    let conversation = await Conversation.findOne({
      participants: { $all: [senderId, receiverId] },
    });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [senderId, receiverId],
      });
    }

    let resolvedMessageType = 'text';
    let fileUrl = '';
    let fileName = '';
    let fileSize = 0;

    if (uploadedFile) {
      resolvedMessageType = uploadedFile.mimetype.includes('image')
        ? 'image'
        : 'file';
      fileUrl = `/uploads/${uploadedFile.filename}`;
      fileName = uploadedFile.originalname;
      fileSize = uploadedFile.size;
    }

    const newMessage = await Message.create({
      senderId,
      receiverId,
      message: normalizedMessage,
      messageType: resolvedMessageType,
      fileUrl,
      fileName,
      fileSize,
      replyTo: replyTo || null,
    });

    conversation.lastMessage = newMessage._id;
    await conversation.save();

    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      newMessage.status = 'delivered';
      await newMessage.save();
    }

    const populatedMessage = await Message.findById(newMessage._id)
      .populate('senderId', 'username profilePic')
      .populate('receiverId', 'username profilePic')
      .populate({
        path: 'replyTo',
        populate: { path: 'senderId', select: 'username profilePic' },
      });

    if (receiverSocketId) {
      io.to(receiverSocketId).emit('newMessage', populatedMessage);
    }

    const senderSocketId = getReceiverSocketId(senderId);
    if (receiverSocketId && senderSocketId) {
      io.to(senderSocketId).emit('messageDelivered', {
        messageId: newMessage._id,
        receiverId,
      });
    }

    return res.status(201).json(populatedMessage);
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

const markMessagesSeen = async (req, res) => {
  try {
    const receiverId = getAuthUserId(req);
    const senderId = req.params.userId;

    await Message.updateMany(
      { senderId, receiverId, seen: false },
      { $set: { seen: true, status: 'seen' } }
    );

    const senderSocketId = getReceiverSocketId(senderId);
    if (senderSocketId) {
      io.to(senderSocketId).emit('messagesSeen', { senderId, receiverId });
    }

    return res.status(200).json({ message: 'Messages marked as seen' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

const getMessages = async (req, res) => {
  try {
    const senderId = getAuthUserId(req);
    const userToChatId = req.params.id;

    const conversation = await Conversation.findOne({
      participants: { $all: [senderId, userToChatId] },
    });

    if (!conversation) {
      return res.status(200).json([]);
    }

    const messages = await Message.find({
      $or: [
        { senderId, receiverId: userToChatId },
        { senderId: userToChatId, receiverId: senderId },
      ],
      deletedFor: { $ne: senderId },
    })
      .populate('senderId', 'username profilePic')
      .populate('receiverId', 'username profilePic')
      .populate({
        path: 'replyTo',
        populate: { path: 'senderId', select: 'username profilePic' },
      })
      .sort({ createdAt: 1 });

    return res.status(200).json(messages);
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

const getSidebarUsers = async (req, res) => {
  try {
    const loggedInUserId = getAuthUserId(req);
    const users = await User.find({ _id: { $ne: loggedInUserId } }).select(
      '-password'
    );

    return res.status(200).json(users);
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

const clearChat = async (req, res) => {
  try {
    const me = getAuthUserId(req);
    const userId = req.params.userId;

    await Message.deleteMany({
      $or: [
        { senderId: me, receiverId: userId },
        { senderId: userId, receiverId: me },
      ],
    });

    await Conversation.findOneAndUpdate(
      { participants: { $all: [me, userId] } },
      { $set: { lastMessage: null } },
      { new: true }
    );

    return res.status(200).json({ message: 'Chat cleared' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

const deleteMessage = async (req, res) => {
  try {
    const userId = getAuthUserId(req);
    const { messageId } = req.params;
    const { deleteType } = req.body;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    if (deleteType === 'everyone') {
      const senderId =
        typeof message.senderId === 'object' ? message.senderId?._id : message.senderId;
      if (String(senderId) !== String(userId)) {
        return res.status(403).json({ message: 'Not authorized to delete this message' });
      }

      const receiverId = message.receiverId?.toString?.() || message.receiverId;
      message.isDeleted = true;
      message.message = 'This message was deleted';
      message.isEdited = false;
      message.editedAt = null;
      await message.save();

      await message.populate('senderId', 'username profilePic');
      await message.populate('receiverId', 'username profilePic');
      await message.populate({
        path: 'replyTo',
        populate: { path: 'senderId', select: 'username profilePic' },
      });

      const receiverSocketId = getReceiverSocketId(receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('messageDeleted', message);
      }

      return res.status(200).json(message);
    }

    if (deleteType === 'self') {
      await Message.findByIdAndUpdate(messageId, {
        $addToSet: { deletedFor: userId },
      });
      const updatedMessage = await Message.findById(messageId);
      return res.status(200).json(updatedMessage);
    }

    return res.status(400).json({ message: 'Invalid delete type' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

const editMessage = async (req, res) => {
  try {
    const userId = getAuthUserId(req);
    const { messageId } = req.params;
    const { message: newMessage = '' } = req.body;
    const normalizedMessage = newMessage.trim();

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    if (message.isDeleted) {
      return res.status(400).json({ message: 'Cannot edit a deleted message' });
    }

    const senderId =
      typeof message.senderId === 'object' ? message.senderId?._id : message.senderId;
    if (String(senderId) !== String(userId)) {
      return res.status(403).json({ message: 'Not authorized to edit this message' });
    }

    message.message = normalizedMessage;
    message.isEdited = true;
    message.editedAt = new Date();
    await message.save();

    const receiverId = message.receiverId?.toString?.() || message.receiverId;
    await message.populate('senderId', 'username profilePic');
    await message.populate('receiverId', 'username profilePic');
    await message.populate({
      path: 'replyTo',
      populate: { path: 'senderId', select: 'username profilePic' },
    });

    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('messageEdited', message);
    }

    return res.status(200).json(message);
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

const toggleStar = async (req, res) => {
  try {
    const { messageId } = req.params;
    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    message.isStarred = !message.isStarred;
    await message.save();

    await message.populate('senderId', 'username profilePic');
    await message.populate('receiverId', 'username profilePic');
    await message.populate({
      path: 'replyTo',
      populate: { path: 'senderId', select: 'username profilePic' },
    });

    return res.status(200).json(message);
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  sendMessage,
  getMessages,
  getSidebarUsers,
  markMessagesSeen,
  clearChat,
  deleteMessage,
  editMessage,
  toggleStar,
};
