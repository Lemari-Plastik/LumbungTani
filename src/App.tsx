/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AdminApp } from './components/admin/AdminApp';
import { AuthModal } from './components/auth/AuthModal';
import { ToastContainer } from './components/common/AppPrimitives';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { EASE_ORGANIC } from './components/common/MotionPrimitives';
import { FarmerApp } from './components/farmer/FarmerApp';
import { PublicApp } from './components/public/PublicApp';
import { WarehouseApp } from './components/warehouse/WarehouseApp';
import { LumbungTaniProvider, useLumbungTani } from './context/LumbungTaniContext';

const LumbungTaniShell: React.FC = () => {
  const { activeRole, canAccessFarmerPortal, canAccessWarehousePortal, canAccessAdminPortal } =
    useLumbungTani();

  const effectiveRole =
    activeRole === 'admin' && canAccessAdminPortal
      ? 'admin'
      : activeRole === 'warehouse' && canAccessWarehousePortal
      ? 'warehouse'
      : activeRole === 'farmer' && canAccessFarmerPortal
      ? 'farmer'
      : 'public';

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={effectiveRole}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.28, ease: EASE_ORGANIC }}
        >
          {effectiveRole === 'public' && <PublicApp />}
          {effectiveRole === 'farmer' && <FarmerApp />}
          {effectiveRole === 'warehouse' && <WarehouseApp />}
          {effectiveRole === 'admin' && <AdminApp />}
        </motion.div>
      </AnimatePresence>
      <AuthModal />
      <ToastContainer />
    </>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <LumbungTaniProvider>
          <LumbungTaniShell />
        </LumbungTaniProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
