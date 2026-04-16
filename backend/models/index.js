const User = require('./User');
const Employee = require('./Employee');
const Project = require('./Project');
const Client = require('./Client');
const Role = require('./Role');
const MonthlyData = require('./MonthlyData');
const Invoice = require('./Invoice');

Project.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' });
Employee.hasMany(Project, { foreignKey: 'employeeId', as: 'projects', onDelete: 'CASCADE', hooks: true });
Role.hasMany(Employee, { foreignKey: 'roleId', as: 'employees' });
Employee.belongsTo(Role, { foreignKey: 'roleId', as: 'roleData' });

MonthlyData.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' });
Employee.hasMany(MonthlyData, { foreignKey: 'employeeId', as: 'monthlyStats', onDelete: 'CASCADE', hooks: true });

Invoice.belongsTo(Client, { targetKey: 'dolibarrId', foreignKey: 'client_id', as: 'client', constraints: false });
Client.hasMany(Invoice, { sourceKey: 'dolibarrId', foreignKey: 'client_id', as: 'invoices', constraints: false });

module.exports = {
  User,
  Employee,
  Project,
  Client,
  Role,
  MonthlyData,
  Invoice
};
