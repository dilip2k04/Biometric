import User from "../models/User.js";

export const getUsers = async (req, res) => {
  const users = await User.find().sort({ biometricId: 1 });

  res.json(users);
};

export const updatePhone = async (req, res) => {
  const { phoneNumber } = req.body;

  const user = await User.findOne({
    biometricId: req.params.id
  });

  if (!user) {
    return res.status(404).json({
      error: "User not found"
    });
  }

  user.phoneNumber = phoneNumber;

  await user.save();

  res.json(user);
};