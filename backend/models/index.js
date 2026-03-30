const User = require('./User');
const Employee = require('./Employee');
const Project = require('./Project');
const Client = require('./Client');
const Role = require('./Role');

Project.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' });
Employee.hasMany(Project, { foreignKey: 'employeeId', as: 'projects' });
Role.hasMany(Employee, { foreignKey: 'roleId', as: 'employees' });
Employee.belongsTo(Role, { foreignKey: 'roleId', as: 'roleData' });

module.exports = {
  User,
  Employee,
  Project,
  Client,
  Role
};
