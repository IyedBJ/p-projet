const express = require('express');
const router = express.Router();
const { Project, Employee } = require('../models');

router.get('/', async (req, res) => {
  try {
    const projects = await Project.findAll({
      include: [{ model: Employee, as: 'employee', attributes: ['name', 'email', 'role', 'avatar', 'tjm'] }],
      order: [['createdAt', 'DESC']]
    });
    res.json(projects);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const project = await Project.create({
      title: req.body.title,
      ref: req.body.ref || `PRJ-${Date.now()}`,
      employeeId: req.body.employeeId,
      clientDolibarrId: req.body.clientDolibarrId,
      clientName: req.body.clientName,
      tjm: Number(req.body.tjm) || 0,
      status: req.body.status || 'En cours',
      marge: Number(req.body.marge) || 0,
      remarque: req.body.remarque || '',
    });
    
    const populated = await Project.findByPk(project.id, {
      include: [{ model: Employee, as: 'employee', attributes: ['name', 'email', 'role', 'avatar', 'tjm'] }]
    });
    
    res.status(201).json(populated);
  } catch (err) {
    console.error('POST /api/projects error:', err);
    res.status(400).json({ message: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const [updatedCount] = await Project.update(
      {
        title: req.body.title,
        ref: req.body.ref,
        employeeId: req.body.employeeId,
        clientDolibarrId: req.body.clientDolibarrId,
        clientName: req.body.clientName,
        tjm: Number(req.body.tjm),
        status: req.body.status,
        marge: Number(req.body.marge),
        remarque: req.body.remarque,
      },
      { where: { id: req.params.id } }
    );

    if (updatedCount === 0) return res.status(404).json({ message: 'Projet non trouvé' });
    
    const updated = await Project.findByPk(req.params.id, {
      include: [{ model: Employee, as: 'employee', attributes: ['name', 'email', 'role', 'avatar', 'tjm'] }]
    });
    
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const deletedCount = await Project.destroy({ where: { id: req.params.id } });
    if (deletedCount === 0) return res.status(404).json({ message: 'Projet non trouvé' });
    res.json({ message: 'Projet supprimé' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
