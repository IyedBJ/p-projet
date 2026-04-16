const jwt = require('jsonwebtoken');

const protect = (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || "secret_jwt");
      req.user = decoded;
      next();
    } catch (error) {
      console.error(error);
      return res.status(401).json({ message: 'Non autorisé, token invalide' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Non autorisé, pas de token' });
  }
};

const admin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ message: 'Non autorisé, rôle administrateur requis' });
  }
};

const finance = (req, res, next) => {
  if (req.user && (req.user.role === 'finance' || req.user.role === 'admin')) {
    next();
  } else {
    res.status(403).json({ message: 'Non autorisé, accès finance requis' });
  }
};

module.exports = { protect, admin, finance };
//  Utilisation dans une route Express


// authController.js est appelé une seule fois au moment de la connexion.

// Les middlewares (protect, admin, finance) sont appelés à chaque requête sur les routes protégées.

// Le middleware protect est indispensable pour que req.user existe ; sans lui, admin et finance échoueront.

// La sécurité repose sur le secret JWT : il doit être identique dans authController et dans le script de middlewares.