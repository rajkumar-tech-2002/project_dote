import React from 'react';
import { motion } from 'framer-motion';
import { Construction, Clock, Mail, Phone } from 'lucide-react';

const Maintenance = () => {
  return (
    <div className="maintenance-container">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        className="maintenance-content"
      >
        <div className="icon-wrapper">
          <motion.div
            animate={{ 
              rotate: [0, 10, -10, 10, 0],
            }}
            transition={{ 
              duration: 2, 
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <Construction size={80} className="maintenance-icon" />
          </motion.div>
        </div>

        <h1 className="maintenance-title">System Under Maintenance</h1>
        <p className="maintenance-description">
          We are currently performing scheduled maintenance to improve our services. 
          We'll be back online shortly. Thank you for your patience!
        </p>

        <div className="maintenance-info">
          <div className="info-item">
            <Clock size={20} />
            <span>Estimated downtime: 12 hours</span>
          </div>
        </div>

        <div className="maintenance-footer">
          <p>&copy; {new Date().getFullYear()} Directorate of Technical Education. All rights reserved.</p>
        </div>
      </motion.div>

      {/* Decorative background elements */}
      <div className="bg-circle circle-1"></div>
      <div className="bg-circle circle-2"></div>
    </div>
  );
};

export default Maintenance;
