/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { BottomNavBar } from './components/BottomNavBar';
import { DocumentScanner } from './components/scanner/DocumentScanner';
import { QrBarcodeStudio } from './components/scanner/QrBarcodeStudio';
import { PdfStudio } from './components/pdf/PdfStudio';
import { SettingsView } from './components/settings/SettingsView';
import { HelpCenter } from './components/help/HelpCenter';
import { ToastContainer } from './components/ui/ToastContainer';
import { ExternalOpenChooserModal } from './components/common/ExternalOpenChooserModal';

const MainLayout: React.FC = () => {
  const { activeTab, currentTheme } = useApp();
  const [triggerCameraCounter, setTriggerCameraCounter] = useState(0);

  // Map sub-tabs to PdfStudio
  const isPdfTab =
    activeTab === 'pdf-studio' ||
    activeTab === 'viewer' ||
    activeTab === 'images-to-pdf' ||
    activeTab === 'creator' ||
    activeTab === 'ai-creator';

  const initialPdfSubTab =
    activeTab === 'images-to-pdf'
      ? 'images-to-pdf'
      : activeTab === 'creator'
      ? 'creator'
      : activeTab === 'ai-creator'
      ? 'ai-creator'
      : 'viewer';

  return (
    <div className={`min-h-screen flex flex-col ${currentTheme.bgClass} ${currentTheme.textPrimaryClass} ${currentTheme.patternClass} transition-colors duration-300 font-sans`}>
      {/* Top Bar */}
      <Header onTriggerScan={() => setTriggerCameraCounter(c => c + 1)} />

      {/* Main Content Area */}
      <main className="flex-1 w-full pb-24">
        {activeTab === 'scanner' && <DocumentScanner key={triggerCameraCounter} />}
        {activeTab === 'qr-studio' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <QrBarcodeStudio />
          </div>
        )}
        {isPdfTab && <PdfStudio initialSubTab={initialPdfSubTab} />}
        {activeTab === 'settings' && <SettingsView />}
        {activeTab === 'help' && <HelpCenter />}
      </main>

      {/* Bottom Navigation Bar */}
      <BottomNavBar />

      {/* External Open With Chooser Modal */}
      <ExternalOpenChooserModal />

      {/* Toast Feedback Messages */}
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}
