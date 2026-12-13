export function serializeUser(user) {
  return {
    id: user._id ?? user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    groupId: user.groupId ?? null
  };
}
