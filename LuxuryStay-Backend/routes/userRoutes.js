const express = require("express");
const router = express.Router();

const {
  getPermissionCatalog,
  getUserPermissions,
  updateUserPermissions
} = require("../controllers/permissionController");

const {
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
  updateProfileImage,
  removeProfileImage,
  createUser,
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  restoreUser
} = require("../controllers/userController");

const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");
const { adminPasswordPolicy } = require("../middleware/passwordPolicyMiddleware");

const uploadUserImage = require("../middleware/userImageUpload");

router.get(
  "/profile/me",
  protect,
  getMyProfile
);

router.patch(
  "/profile/me",
  protect,
  updateMyProfile
);

router.patch(
  "/profile/password",
  protect,
  changeMyPassword
);

router.patch(
  "/profile/image",
  protect,
  uploadUserImage.single("image"),
  updateProfileImage
);

router.delete(
  "/profile/image",
  protect,
  removeProfileImage
);

router.use(
  protect,
  authorize("admin")
);

router.get(
  "/permissions/catalog",
  getPermissionCatalog
);

router.get(
  "/:id/permissions",
  getUserPermissions
);

router.put(
  "/:id/permissions",
  updateUserPermissions
);

router.post(
  "/",
  createUser
);

router.get(
  "/",
  getUsers
);

router.get(
  "/:id",
  getUserById
);

router.put(
  "/:id",
  adminPasswordPolicy,
  updateUser
);

router.patch(
  "/:id/restore",
  restoreUser
);

router.delete(
  "/:id",
  deleteUser
);

module.exports = router;