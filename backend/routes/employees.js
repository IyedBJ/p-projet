const express = require('express');
const router = express.Router();
const { Employee, Role, Project, MonthlyData } = require('../models');

router.get('/', async (req, res) => {
  try {
    const employees = await Employee.findAll({ 
      include: [{ model: Role, as: 'roleData' }],
      order: [['createdAt', 'DESC']] 
    });
    res.json(employees);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const newEmployee = await Employee.create({
      IdEmp: req.body.IdEmp || `EMP-${Date.now()}`,
      name: req.body.name,
      email: req.body.email,
      role: req.body.role,
      roleId: req.body.roleId,
      ssn: req.body.ssn,
      address: req.body.address,
      tjm: req.body.tjm,
      status: req.body.status || "Neutre",
      avatar: req.body.avatar
    });
    res.status(201).json(newEmployee);
  } catch (err) {
    console.error("Erreur detaillée POST /api/employees:", err);
    res.status(400).json({ message: err.message, detailedError: err });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    await Project.destroy({ where: { employeeId: id } });
    await MonthlyData.destroy({ where: { employeeId: id } });

    const deletedCount = await Employee.destroy({ where: { id } });
    if (deletedCount === 0) return res.status(404).json({ message: 'Salarié non trouvé' });
    res.json({ message: 'Salarié supprimé' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const [updatedCount] = await Employee.update(
      {
        name: req.body.name,
        email: req.body.email,
        role: req.body.role,
        roleId: req.body.roleId,
        ssn: req.body.ssn,
        address: req.body.address,
        tjm: req.body.tjm,
        status: req.body.status,
        avatar: req.body.avatar
      },
      { where: { id: req.params.id } }
    );
    if (updatedCount === 0) return res.status(404).json({ message: 'Salarié non trouvé' });
    
    const updatedEmployee = await Employee.findByPk(req.params.id);
    res.json(updatedEmployee);
  } catch (err) {
    console.error("Erreur detaillée PUT /api/employees/:id:", err);
    res.status(400).json({ message: err.message, detailedError: err });
  }
});

module.exports = router;
