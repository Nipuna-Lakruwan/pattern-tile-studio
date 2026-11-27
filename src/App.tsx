/*
 * File: src/App.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Root application component hydrating shareable #preset=... URL hash links
 *              and hosting the Pattern Tile Studio workspace.
 */

import React, { useState } from 'react';
import { DEFAULT_PATTERN_CONFIG, type PatternConfig } from './types/pattern';
import { decodePresetToken } from './engine/exportCodec';
import { StudioView } from './components/StudioView';

export const App: React.FC = () => {
  const [config, setConfig] = useState<PatternConfig>(() => {
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#preset=')) {
      const decoded = decodePresetToken(window.location.hash);
      if (decoded) {
        return decoded;
      }
    }
    return DEFAULT_PATTERN_CONFIG;
  });

  return <StudioView config={config} onChangeConfig={setConfig} />;
};

export default App;
