const usersByEmail = new Map();
const usersById = new Map();

function addUser(user) {
  usersByEmail.set(user.email, user);
  usersById.set(user.id, user);
}

module.exports = {
  addUser,
  findUserByEmail: (email) => usersByEmail.get(email),
  findUserById: (id) => usersById.get(id),
};
