/**
 * Verifies that no screen in this app loads, renders, or runs its mount effects
 * with an undefined function, and reports translation coverage gaps.
 *
 * Two complementary passes:
 *
 *   STATIC  — parses every project file and asserts each relative import
 *             resolves to a name the target module really exports. This catches
 *             typos inside callbacks that never execute at mount.
 *
 *   RUNTIME — Babel-transforms the real sources, stubs only the packages that
 *             cannot load in Node, then renders every screen inside the real
 *             ThemeProvider + I18nProvider and runs the resulting mount effects,
 *             re-rendering between passes so state loaded from storage is
 *             rendered too. This is where "undefined is not a function" on
 *             mount actually surfaces.
 *
 * Exit code is gated on undefined-function / load errors. Missing translation
 * keys are advisories, because t() falls back to the default language.
 *
 * Run: node scripts/verify-render-graph.js
 */
const path = require('path');
const fs = require('fs');
const Module = require('module');
const babel = require('@babel/core');
const parser = require('@babel/parser');
const traverseModule = require('@babel/traverse');
const traverse = traverseModule.default || traverseModule;

const PROJECT_ROOT = path.resolve(__dirname, '..');
const TARGET = path.join(PROJECT_ROOT, 'src/screens/OnboardingScreen.js');

/* ------------------------------ React stub -------------------------------- */

const ELEMENT = Symbol('element');
const FRAGMENT = Symbol('Fragment');
const providerValues = new Map();
const instanceStores = new Map();
const effectQueue = [];
const capturedNodes = [];
let currentInstance = null;

function resetRenderState() {
  providerValues.clear();
  instanceStores.clear();
  effectQueue.length = 0;
  capturedNodes.length = 0;
  currentInstance = null;
}

function nextHook(initial) {
  const inst = currentInstance;
  if (!inst) throw new Error('hook called with no active component instance');
  const i = inst.hookIndex++;
  if (inst.hooks.length <= i) inst.hooks.push(initial());
  return inst.hooks[i];
}

function useState(initial) {
  const slot = nextHook(() => [typeof initial === 'function' ? initial() : initial]);
  const setState = (next) => {
    slot[0] = typeof next === 'function' ? next(slot[0]) : next;
  };
  return [slot[0], setState];
}
function useReducer(reducer, initialArg, init) {
  const slot = nextHook(() => [init ? init(initialArg) : initialArg]);
  return [slot[0], (action) => { slot[0] = reducer(slot[0], action); }];
}
function useRef(initial) {
  return nextHook(() => ({ current: initial }));
}
function useMemo(factory, deps) {
  const slot = nextHook(() => ({ deps: undefined, value: undefined, first: true }));
  const changed = slot.first || !deps || !slot.deps || deps.some((d, i) => !Object.is(d, slot.deps[i]));
  if (changed) { slot.value = factory(); slot.deps = deps; slot.first = false; }
  return slot.value;
}
function useCallback(fn, deps) { return useMemo(() => fn, deps); }
function useContext(ctx) {
  if (ctx && ctx.__isProvider) {
    return providerValues.has(ctx) ? providerValues.get(ctx) : ctx.__defaultValue;
  }
  return ctx ? ctx.__defaultValue : undefined;
}
function useEffect(fn, deps) {
  const slot = nextHook(() => ({ deps: undefined, first: true, cleanup: undefined }));
  const changed = slot.first || !deps || !slot.deps || deps.some((d, i) => !Object.is(d, slot.deps[i]));
  if (!changed) return;
  slot.deps = deps;
  slot.first = false;
  effectQueue.push(() => {
    if (typeof slot.cleanup === 'function') {
      try { slot.cleanup(); } catch (error) { console.warn('[harness] cleanup threw', error); }
    }
    slot.cleanup = fn();
  });
}
function useLayoutEffect(fn, deps) { return useEffect(fn, deps); }
function useImperativeHandle() {}
function useId() { return ':r0:'; }
function useSyncExternalStore(sub, getSnapshot) { return getSnapshot(); }
function useTransition() { return [false, (fn) => fn()]; }
function useDeferredValue(v) { return v; }

function createContext(defaultValue) {
  const ctx = { __isProvider: true, __defaultValue: defaultValue };
  ctx.Provider = ctx;
  return ctx;
}

class ComponentStub {
  constructor(props) { this.props = props; this.state = {}; }
  setState() {}
}

const React = {
  createElement(type, props, ...children) {
    const merged = { ...(props || {}) };
    if (children.length === 1) merged.children = children[0];
    else if (children.length > 1) merged.children = children;
    return { $$typeof: ELEMENT, type, props: merged };
  },
  Fragment: FRAGMENT,
  createContext,
  useState, useReducer, useRef, useMemo, useCallback, useContext,
  useEffect, useLayoutEffect, useImperativeHandle, useId,
  useSyncExternalStore, useTransition, useDeferredValue,
  Component: ComponentStub,
  PureComponent: class extends ComponentStub {},
  memo: (c) => c,
  forwardRef: (render) => render,
  createRef: () => ({ current: null }),
  Children: {
    map(children, fn) {
      const list = Array.isArray(children) ? children : [children];
      return list.map(fn).filter((c) => c != null && c !== false);
    },
    toArray(children) { return Array.isArray(children) ? children : [children]; },
  },
};

/* ------------------------------ Renderer ---------------------------------- */

function renderNode(node, keyPath) {
  if (node == null || node === false || node === true) return null;
  if (Array.isArray(node)) {
    return node.map((child, i) => renderNode(child, `${keyPath}[${i}]`));
  }
  if (node.$$typeof !== ELEMENT) return null;

  const { type, props } = node;
  capturedNodes.push(node);

  if (type === FRAGMENT) return renderNode(props.children, keyPath);
  if (typeof type === 'string') return renderNode(props.children, `${keyPath}<host>`);

  if (type && type.__isProvider) {
    const had = providerValues.has(type);
    const previous = providerValues.get(type);
    providerValues.set(type, props.value);
    try { return renderNode(props.children, `${keyPath}<provider>`); }
    finally { if (had) providerValues.set(type, previous); else providerValues.delete(type); }
  }

  if (typeof type === 'function') {
    if (type.prototype && type.prototype.isReactComponent) {
      const instance = new type(props);
      instance.props = props;
      if (typeof instance.render === 'function') {
        return renderNode(instance.render(), `${keyPath}<class:${type.name}>`);
      }
      return null;
    }
    const storeKey = `${keyPath}<fn:${type.displayName || type.name || 'anonymous'}>`;
    if (!instanceStores.has(storeKey)) {
      instanceStores.set(storeKey, { hooks: [], hookIndex: 0 });
    }
    const store = instanceStores.get(storeKey);
    store.hookIndex = 0;
    const prev = currentInstance;
    currentInstance = store;
    let out;
    try {
      out = type(props);
    } finally {
      currentInstance = prev;
    }
    return renderNode(out, storeKey);
  }

  if (type && typeof type === 'object' && type.render) {
    return renderNode(type.render(props, null), `${keyPath}<fwd>`);
  }

  return renderNode(props.children, `${keyPath}<unknown>`);
}

/**
 * Renders repeatedly, running mount effects and awaiting them between passes,
 * so screens are also rendered in their post-storage-load state.
 */
async function renderTree(element, passes) {
  const errors = [];
  const totalPasses = passes || 3;
  for (let pass = 0; pass < totalPasses; pass++) {
    currentInstance = null;
    try {
      renderNode(element, 'root');
    } catch (error) {
      errors.push({ phase: `render pass ${pass + 1}`, error });
      break;
    }

    const queued = effectQueue.splice(0, effectQueue.length);
    const asyncResults = [];
    queued.forEach((run, i) => {
      try {
        const result = run();
        if (result && typeof result.then === 'function') asyncResults.push(result);
      } catch (error) {
        errors.push({ phase: `effect pass ${pass + 1} #${i + 1}`, error });
      }
    });

    const settled = await Promise.allSettled(asyncResults);
    settled.forEach((outcome, i) => {
      if (outcome.status === 'rejected') {
        errors.push({ phase: `async effect pass ${pass + 1} #${i + 1}`, error: outcome.reason });
      }
    });
  }
  return errors;
}

/* -------------------------- Native module stubs -------------------------- */

const hostComponent = (name) => {
  const C = (props) => React.createElement(name, props);
  C.displayName = name;
  return C;
};

class AnimatedValue {
  constructor(value) { this.value = value; }
  setValue(v) { this.value = v; }
  interpolate() { return { __interpolated: true }; }
}
const AnimatedCommand = class { start(cb) { if (cb) cb({ finished: true }); } stop() {} };
const Animated = {
  Value: AnimatedValue,
  timing: () => new AnimatedCommand(),
  spring: () => new AnimatedCommand(),
  decay: () => new AnimatedCommand(),
  delay: () => new AnimatedCommand(),
  sequence: () => new AnimatedCommand(),
  parallel: () => new AnimatedCommand(),
  loop: () => new AnimatedCommand(),
  stagger: () => new AnimatedCommand(),
  event: () => () => {},
  createAnimatedComponent: (c) => c,
  View: hostComponent('Animated.View'),
  Text: hostComponent('Animated.Text'),
  Image: hostComponent('Animated.Image'),
  ScrollView: hostComponent('Animated.ScrollView'),
  FlatList: hostComponent('Animated.FlatList'),
};

const StyleSheet = {
  create: (styles) => styles,
  flatten: (style) => style,
  absoluteFill: {},
  hairlineWidth: 1,
};

const asyncStorageStore = new Map();
const AsyncStorage = {
  getItem: async (k) => (asyncStorageStore.has(k) ? asyncStorageStore.get(k) : null),
  setItem: async (k, v) => { asyncStorageStore.set(k, v); },
  removeItem: async (k) => { asyncStorageStore.delete(k); },
  clear: async () => { asyncStorageStore.clear(); },
  getAllKeys: async () => [...asyncStorageStore.keys()],
  multiGet: async (keys) => keys.map((k) => [k, asyncStorageStore.get(k) ?? null]),
  multiSet: async (pairs) => { pairs.forEach(([k, v]) => asyncStorageStore.set(k, v)); },
};

function makeAudioPlayer() {
  return {
    play() {}, pause() {}, remove() {}, replace() { return Promise.resolve(); }, seekTo() {},
    setPlaybackRate() {}, setVolume() {}, setLoop() {}, setMuted() {},
    volume: 1, muted: false, loop: false, playing: false, currentTime: 0,
  };
}
function makeAudioStatus() {
  return {
    didJustFinish: false, isLoaded: false, isPlaying: false, playing: false,
    position: 0, currentTime: 0, duration: 0, didJustUpdate: false,
  };
}

const STUBS = {
  react: React,
  'react/jsx-runtime': {
    jsx: (type, props, key) => ({ ...React.createElement(type, props), key }),
    jsxs: (type, props, key) => ({ ...React.createElement(type, props), key }),
    Fragment: FRAGMENT,
  },
  'react/jsx-dev-runtime': {
    jsxDEV: (type, props, key) => ({ ...React.createElement(type, props), key }),
    Fragment: FRAGMENT,
  },
  'react-native': {
    View: hostComponent('View'),
    Text: hostComponent('Text'),
    ScrollView: hostComponent('ScrollView'),
    Pressable: hostComponent('Pressable'),
    TextInput: hostComponent('TextInput'),
    Image: hostComponent('Image'),
    FlatList: hostComponent('FlatList'),
    SectionList: hostComponent('SectionList'),
    Modal: hostComponent('Modal'),
    Switch: hostComponent('Switch'),
    ActivityIndicator: hostComponent('ActivityIndicator'),
    TouchableOpacity: hostComponent('TouchableOpacity'),
    StatusBar: hostComponent('StatusBar'),
    StyleSheet,
    Animated,
    Platform: { OS: 'android', select: (o) => (o.android !== undefined ? o.android : o.default) },
    Dimensions: { get: () => ({ width: 411, height: 891 }) },
    I18nManager: { isRTL: false, allowRTL() {}, forceRTL() {} },
    Alert: { alert() {} },
    Vibration: { cancel() {}, vibrate() {} },
    Linking: { openURL() {}, addEventListener: () => ({ remove() {} }) },
    Keyboard: { dismiss() {} },
    AppState: { addEventListener: () => ({ remove() {} }) },
  },
  'react-native-safe-area-context': {
    SafeAreaProvider: ({ children }) => React.createElement(React.Fragment, null, children),
    SafeAreaView: hostComponent('SafeAreaView'),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    initialWindowMetrics: {
      insets: { top: 0, bottom: 0, left: 0, right: 0 },
      frame: { x: 0, y: 0, width: 411, height: 891 },
    },
  },
  '@expo/vector-icons': new Proxy({}, {
    get(_t, prop) {
      if (prop === '__esModule') return true;
      return hostComponent(String(prop));
    },
    has: () => true,
  }),
  '@react-native-async-storage/async-storage': { __esModule: true, default: AsyncStorage },
  '@react-native-community/datetimepicker': {
    __esModule: true,
    default: hostComponent('DateTimePicker'),
    DateTimePickerAndroid: { open: async () => ({ action: 'dismissed' }) },
  },
  expo: {
    isRunningInExpoGo: () => true,
    registerRootComponent: () => {},
    registerRootComponentAsync: async () => {},
  },
  'expo-notifications': new Proxy({}, { get: () => () => {}, has: () => true }),
  'expo-audio': {
    __esModule: true,
    useAudioPlayer: () => makeAudioPlayer(),
    useAudioPlayerStatus: () => makeAudioStatus(),
    useAudioRecorder: () => ({ record: async () => {}, stop: async () => {}, uri: null }),
    createAudioPlayer: () => makeAudioPlayer(),
    setAudioModeAsync: async () => {},
    setIsAudioActiveAsync: async () => {},
    RecordingPresets: { HIGH_QUALITY: {}, LOW_QUALITY: {} },
    requestRecordingPermissionsAsync: async () => ({ granted: true }),
    getAudioContext: () => ({}),
  },
  'expo-file-system': {
    __esModule: true,
    Paths: { document: { uri: 'file:///mock/documents/' }, cache: { uri: 'file:///mock/cache/' } },
    File: class {
      constructor(p) { this.uri = String(p); this.exists = false; }
      create() { return this; }
      delete() {}
      copy() { return Promise.resolve(); }
      write() {}
    },
    Directory: class {
      constructor(parent, name) { this.uri = `file:///mock/${name || 'dir'}/`; this.exists = true; }
      create() { return this; }
      delete() {}
      createFile() { return { uri: `${this.uri}f.wav` }; }
    },
  },
  'expo-document-picker': {
    __esModule: true,
    default: new Proxy({}, { get: () => async () => ({ canceled: true }) }),
  },
  'expo-image-picker': new Proxy({}, { get: () => async () => ({ canceled: true }) }),
  'expo-font': { isLoaded: () => true, loadAsync: async () => {}, useFonts: () => [true, null] },
  'expo-asset': { Asset: class {}, fromModule: () => ({}) },
  'expo-status-bar': { StatusBar: hostComponent('StatusBar') },
  '@react-navigation/native': {
    NavigationContainer: hostComponent('NavigationContainer'),
    DefaultTheme: { dark: false, colors: {} },
    DarkTheme: { dark: true, colors: {} },
    useNavigation: () => ({
      navigate() {}, goBack() {}, setOptions() {},
      addListener: () => ({ remove() {} }),
    }),
    useRoute: () => ({ params: {} }),
    useFocusEffect: (callback) => { effectQueue.push(callback); },
    useIsFocused: () => true,
  },
  '@react-navigation/bottom-tabs': {
    createBottomTabNavigator: () => ({ Navigator: hostComponent('Tab.Navigator'), Screen: hostComponent('Tab.Screen') }),
  },
  '@react-navigation/native-stack': {
    createNativeStackNavigator: () => ({ Navigator: hostComponent('Stack.Navigator'), Screen: hostComponent('Stack.Screen') }),
  },
  'react-native-screens': { enableScreens() {}, enableFreeze() {} },
};

/* ------------------------- Babel require hook ---------------------------- */

const JSX_PLUGIN = require('@babel/plugin-transform-react-jsx');
const CJS_PLUGIN = require('@babel/plugin-transform-modules-commonjs');

let assetId = 1;
for (const ext of ['.wav', '.mp3', '.m4a', '.ogg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ttf', '.otf']) {
  Module._extensions[ext] = function (module) { module.exports = assetId++; };
}

const origJs = Module._extensions['.js'];
Module._extensions['.js'] = function (module, filename) {
  if (STUBS[filename]) return;
  if (!filename.endsWith('.js')) return origJs(module, filename);
  if (filename.includes(`${path.sep}node_modules${path.sep}`)) return origJs(module, filename);
  if (!filename.startsWith(PROJECT_ROOT)) return origJs(module, filename);

  const { code } = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
    filename,
    babelrc: false,
    configFile: false,
    sourceType: 'module',
    plugins: [[JSX_PLUGIN, { runtime: 'classic' }], CJS_PLUGIN],
  });
  module._compile(code, filename);
};

const origLoad = Module._load;
Module._load = function (request, ...rest) {
  if (Object.prototype.hasOwnProperty.call(STUBS, request)) return STUBS[request];
  return origLoad.call(this, request, ...rest);
};

/* ------------------------------- Reporting ------------------------------- */

const failures = [];
const advisories = [];

function assert(label, fn) {
  try {
    fn();
    console.log(`  PASS  ${label}`);
  } catch (error) {
    failures.push({ label, error });
    console.log(`  FAIL  ${label}\n        ${error && error.message}`);
  }
}

function advise(label, detail) {
  advisories.push({ label, detail });
  console.log(`  WARN  ${label}\n        ${detail}`);
}

function firstLine(error) {
  return (error && error.message ? error.message : String(error)).split('\n')[0];
}

/* ============================ STATIC PASS ================================= */

function collectProjectFiles(dir, acc) {
  const out = acc || [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectProjectFiles(full, out);
    else if (entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

function parseProjectFile(file) {
  return parser.parse(fs.readFileSync(file, 'utf8'), {
    sourceType: 'module',
    sourceFilename: file,
    errorRecovery: true,
    plugins: ['jsx', 'classProperties', 'optionalChaining', 'nullishCoalescingOperator', 'objectRestSpread'],
  });
}

function exportsOf(ast) {
  const names = new Set();
  const stars = new Set();
  let hasDefault = false;
  for (const node of ast.program.body) {
    if (node.type === 'ExportDefaultDeclaration') hasDefault = true;
    else if (node.type === 'ExportNamedDeclaration') {
      if (node.declaration) {
        const d = node.declaration;
        if (d.type === 'VariableDeclaration') d.declarations.forEach((x) => x.id.type === 'Identifier' && names.add(x.id.name));
        else if (d.id) names.add(d.id.name);
      }
      for (const s of node.specifiers || []) {
        if (s.exported.type === 'Identifier') names.add(s.exported.name);
        else if (s.exported.type === 'StringLiteral') names.add(s.exported.value);
      }
    } else if (node.type === 'ExportAllDeclaration') stars.add(node.source.value);
  }
  return { names, stars, hasDefault };
}

function resolveRelative(fromFile, src) {
  const base = path.resolve(path.dirname(fromFile), src);
  for (const candidate of [base, `${base}.js`, path.join(base, 'index.js')]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

console.log('=== PASS 1: static — every import resolves to a real export ===');
const projectFiles = [
  path.join(PROJECT_ROOT, 'App.js'),
  path.join(PROJECT_ROOT, 'index.js'),
  ...collectProjectFiles(path.join(PROJECT_ROOT, 'src')),
].filter((f) => fs.existsSync(f));

const asts = new Map();
for (const f of projectFiles) {
  try {
    asts.set(f, parseProjectFile(f));
  } catch (error) {
    const label = `parse ${path.relative(PROJECT_ROOT, f)}`;
    console.log(`  FAIL  ${label}: ${error.message}`);
    failures.push({ label, error });
  }
}
const exportIndex = new Map();
for (const [f, ast] of asts) exportIndex.set(f, exportsOf(ast));

let importCount = 0;
let importOk = 0;
for (const [f, ast] of asts) {
  for (const node of ast.program.body) {
    if (node.type !== 'ImportDeclaration') continue;
    const src = node.source.value;
    if (!src.startsWith('.')) continue;
    const target = resolveRelative(f, src);
    if (!target) {
      const label = `unresolved import '${src}' in ${path.relative(PROJECT_ROOT, f)}`;
      console.log(`  FAIL  ${label}`);
      failures.push({ label, error: new Error(label) });
      continue;
    }
    const ex = exportIndex.get(target);
    if (!ex) continue;
    for (const s of node.specifiers) {
      importCount++;
      const imported = s.imported ? s.imported.name || s.imported.value : 'default';
      const ok = imported === 'default' ? ex.hasDefault || ex.stars.size > 0 : ex.names.has(imported);
      if (ok) { importOk++; continue; }
      const label = `${path.relative(PROJECT_ROOT, f)}:${s.loc.start.line} imports '${imported}' but ${path.relative(PROJECT_ROOT, target)} does not export it`;
      console.log(`  FAIL  ${label}\n        becomes undefined at runtime -> "undefined is not a function"`);
      failures.push({ label, error: new Error(label) });
    }
  }
}
if (importCount === importOk) {
  console.log(`  PASS  all ${importCount} relative import(s) across ${projectFiles.length} file(s) resolve to real exports`);
}

let unboundCalls = 0;
for (const [f, ast] of asts) {
  const globals = new Set(['require', 'console', 'Math', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean', 'Promise', 'Date', 'Error', 'TypeError', 'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'fetch', 'structuredClone', 'Symbol', 'RegExp', 'Map', 'Set', 'WeakMap', 'WeakSet', 'Intl', 'global', 'globalThis', 'undefined', 'NaN', 'Infinity', 'encodeURIComponent', 'decodeURIComponent', 'URL', 'process', '__DEV__']);
  traverse(ast, {
    CallExpression(p) {
      const callee = p.node.callee;
      if (callee.type !== 'Identifier') return;
      if (globals.has(callee.name)) return;
      if (p.scope.hasBinding(callee.name, true)) return;
      const label = `${path.relative(PROJECT_ROOT, f)}:${callee.loc.start.line} calls unbound '${callee.name}()'`;
      console.log(`  FAIL  ${label}\n        undefined at runtime -> "undefined is not a function"`);
      unboundCalls++;
      failures.push({ label, error: new Error(label) });
    },
  });
}
if (!unboundCalls) console.log('  PASS  no unbound function calls in project code');

/* --------------- STATIC PASS 1b: third-party packages ---------------------- */

console.log('\n=== PASS 1b: static — every third-party import is an installed package ===');

const NODE_MODULES = path.join(PROJECT_ROOT, 'node_modules');

function packageDirOf(spec) {
  const parts = spec.split('/');
  return spec.startsWith('@')
    ? path.join(NODE_MODULES, parts[0], parts[1] || '')
    : path.join(NODE_MODULES, parts[0]);
}

const bareUsage = new Map();
for (const [f, ast] of asts) {
  for (const node of ast.program.body) {
    if (node.type !== 'ImportDeclaration') continue;
    const src = node.source.value;
    if (src.startsWith('.') || src.startsWith('/')) continue;
    if (!bareUsage.has(src)) bareUsage.set(src, `${path.relative(PROJECT_ROOT, f)}:${node.loc.start.line}`);
  }
}

let missingPackages = 0;
for (const [spec, site] of [...bareUsage.entries()].sort()) {
  if (fs.existsSync(packageDirOf(spec))) continue;
  missingPackages++;
  const label = `package '${spec}' is not installed (imported at ${site})`;
  console.log(`  FAIL  ${label}\n        resolves to undefined -> "undefined is not a function"`);
  failures.push({ label, error: new Error(label) });
}

if (!missingPackages) {
  console.log(`  PASS  all ${bareUsage.size} third-party package(s) imported by project code are installed`);
}

/* ============================ RUNTIME PASS =============================== */

const missingByLang = {};

async function main() {
  console.log('\n=== PASS 2: runtime — OnboardingScreen import graph ===');
  const mod = require(TARGET);
  assert('require(OnboardingScreen) evaluates without throwing', () => {
    if (typeof mod.default !== 'function') throw new Error(`default export is ${typeof mod.default}`);
  });

  const { default: OnboardingScreen } = mod;
  const StorageService = require(path.join(PROJECT_ROOT, 'src/services/StorageService.js'));
  const { Layout } = require(path.join(PROJECT_ROOT, 'src/constants/Layout.js'));
  const { getThemeByKey, THEMES } = require(path.join(PROJECT_ROOT, 'src/constants/Themes.js'));
  const { TRANSLATIONS } = require(path.join(PROJECT_ROOT, 'src/i18n/index.js'));
  const { ThemeProvider } = require(path.join(PROJECT_ROOT, 'src/context/ThemeContext.js'));
  const { I18nProvider } = require(path.join(PROJECT_ROOT, 'src/i18n/index.js'));

  for (const fn of ['completeOnboarding', 'hasCompletedOnboarding', 'getTodayMeds', 'getProfiles', 'getDefaultProfile']) {
    assert(`StorageService.${fn} is a function`, () => {
      if (typeof StorageService[fn] !== 'function') throw new Error(`typeof ${fn} === ${typeof StorageService[fn]}`);
    });
  }

  for (const key of ['xs', 'sm', 'md', 'lg', 'xl', 'radiusXs', 'radiusMd', 'fontXs', 'fontSm', 'fontMd', 'fontLg', 'fontXxl', 'iconSm', 'iconMd', 'iconXl', 'elevation1', 'elevation2']) {
    assert(`Layout.${key} is defined`, () => {
      if (Layout[key] === undefined) throw new Error(`Layout.${key} === undefined`);
    });
  }

  const themeTokens = ['key', 'background', 'onBackground', 'surface', 'onSurface', 'surfaceVariant', 'onSurfaceVariant', 'primary', 'onPrimary', 'primaryContainer', 'error', 'border'];
  for (const themeKey of Object.keys(THEMES)) {
    const missing = themeTokens.filter((token) => getThemeByKey(themeKey)[token] === undefined);
    assert(`theme '${themeKey}' provides all ${themeTokens.length} used tokens`, () => {
      if (missing.length) throw new Error(`missing: ${missing.join(', ')}`);
    });
  }

  console.log('\n=== PASS 3: runtime — render + mount effects, every screen ===');
  const screens = ['OnboardingScreen', 'HomeScreen', 'VitalsScreen', 'ArchiveScreen', 'DoctorNotesScreen', 'AddMedicationScreen', 'AlarmScreen', 'SettingsScreen'];

  for (const name of screens) {
    const file = path.join(PROJECT_ROOT, `src/screens/${name}.js`);
    let Screen;
    try {
      Screen = require(file).default;
    } catch (error) {
      const label = `load ${name}`;
      console.log(`  FAIL  ${label}: ${firstLine(error)}`);
      failures.push({ label, error });
      continue;
    }
    console.log(`  PASS  load ${name} (module scope evaluates)`);

    for (const themeKey of ['medical', 'dark']) {
      const label = `${name} [theme=${themeKey}] renders + effects`;
      asyncStorageStore.set('medreminder.settings', JSON.stringify({ themeKey, language: 'ar' }));
      resetRenderState();
      const tree = React.createElement(
        ThemeProvider,
        null,
        React.createElement(I18nProvider, null, React.createElement(Screen, {
          navigation: { navigate() {}, goBack() {}, setOptions() {}, addListener: () => ({ remove() {} }) },
          route: { params: {}, name },
        }))
      );
      const errors = await renderTree(tree, 3);
      if (!errors.length) {
        console.log(`  PASS  ${label}`);
      } else {
        console.log(`  FAIL  ${label}`);
        for (const e of errors) {
          console.log(`        [${e.phase}] ${firstLine(e.error)}`);
        }
        failures.push({ label, error: errors[0].error });
      }
    }
  }

  console.log('\n=== PASS 4: runtime — OnboardingScreen in all 10 languages ===');
  for (const lang of Object.keys(TRANSLATIONS)) {
    asyncStorageStore.set('medreminder.settings', JSON.stringify({ language: lang }));
    resetRenderState();
    const tree = React.createElement(
      ThemeProvider,
      null,
      React.createElement(I18nProvider, null, React.createElement(OnboardingScreen, { onComplete() {} }))
    );
    const errors = await renderTree(tree, 2);
    if (!errors.length) {
      console.log(`  PASS  render + effects lang='${lang}'`);
    } else {
      console.log(`  FAIL  render + effects lang='${lang}'`);
      for (const e of errors) console.log(`        [${e.phase}] ${firstLine(e.error)}`);
      failures.push({ label: `render lang=${lang}`, error: errors[0].error });
    }
  }

  console.log('\n=== PASS 5: ErrorBoundary error path ===');
  const ErrorBoundary = require(path.join(PROJECT_ROOT, 'src/components/ErrorBoundary.js')).default;
  assert('ErrorBoundary is a class component', () => {
    if (typeof ErrorBoundary !== 'function') throw new Error(`typeof ErrorBoundary === ${typeof ErrorBoundary}`);
  });
  const boundaryLabel = 'ErrorBoundary renders fallback for a thrown TypeError';
  const thrown = new TypeError('undefined is not a function');
  const instance = new ErrorBoundary({ children: null });
  instance.state = ErrorBoundary.getDerivedStateFromError(thrown);
  asyncStorageStore.set('medreminder.settings', JSON.stringify({ language: 'en' }));
  resetRenderState();
  const boundaryErrors = await renderTree(
    React.createElement(ThemeProvider, null, React.createElement(I18nProvider, null, instance.render())),
    1
  );
  if (!boundaryErrors.length) console.log(`  PASS  ${boundaryLabel}`);
  else {
    console.log(`  FAIL  ${boundaryLabel}`);
    for (const e of boundaryErrors) console.log(`        [${e.phase}] ${firstLine(e.error)}`);
    failures.push({ label: boundaryLabel, error: boundaryErrors[0].error });
  }

  console.log('\n=== PASS 6: OnboardingScreen real interaction -> handleStart() ===');
  const TextInput = STUBS['react-native'].TextInput;
  const interactionLabel = 'typing a name, ticking consent and pressing Start calls completeOnboarding()';
  asyncStorageStore.set('medreminder.settings', JSON.stringify({ language: 'en' }));
  resetRenderState();
  const interactionTree = React.createElement(
    ThemeProvider,
    null,
    React.createElement(I18nProvider, null, React.createElement(OnboardingScreen, { onComplete() {} }))
  );
  await renderTree(interactionTree, 1);

  const findByType = (type) => capturedNodes.filter((n) => n.type === type);
  const input = findByType(TextInput).pop();
  const consent = capturedNodes.filter((n) => n.props && n.props.accessibilityRole === 'checkbox').pop();
  const startButton = capturedNodes.filter((n) => n.props && typeof n.props.onPress === 'function' && n.props.icon === 'arrow-right').pop();

  if (!input || !consent || !startButton) {
    const label = 'locate OnboardingScreen controls';
    const detail = `input=${!!input} consent=${!!consent} startButton=${!!startButton}`;
    console.log(`  FAIL  ${label} (${detail})`);
    failures.push({ label, error: new Error(detail) });
  } else {
    const errors = [];
    try {
      input.props.onChangeText('Test Patient');
      await renderTree(interactionTree, 1);

      consent.props.onPress();
      await renderTree(interactionTree, 1);

      const startButtonAfter = capturedNodes
        .filter((n) => n.props && typeof n.props.onPress === 'function' && n.props.icon === 'arrow-right')
        .pop();
      const result = startButtonAfter.props.onPress();
      if (result && typeof result.then === 'function') await result;
    } catch (error) {
      errors.push({ phase: 'handleStart', error });
    }

    const onboardingKey = '@has_completed_onboarding';
    if (asyncStorageStore.get(onboardingKey) !== 'true') {
      errors.push({ phase: 'persistence', error: new Error(`${onboardingKey} was not written`) });
    }

    if (!errors.length) console.log(`  PASS  ${interactionLabel}`);
    else {
      console.log(`  FAIL  ${interactionLabel}`);
      for (const e of errors) console.log(`        [${e.phase}] ${firstLine(e.error)}`);
      failures.push({ label: interactionLabel, error: errors[0].error });
    }
  }

  console.log('\n=== Translation coverage (advisory) ===');
  const cards = ['responsibility', 'privacy', 'expiry', 'vibration'];
  const keys = [
    'onboarding.title', 'onboarding.subtitle', 'onboarding.nameLabel',
    'onboarding.namePlaceholder', 'onboarding.nameRequired', 'onboarding.agreement',
    'onboarding.start', 'onboarding.localOnly',
    'error.title', 'error.body', 'error.retry',
    ...cards.flatMap((c) => [`onboarding.${c}Title`, `onboarding.${c}Body`]),
  ];
  for (const [lang, dict] of Object.entries(TRANSLATIONS)) {
    const missing = keys.filter((key) => !dict || dict[key] === undefined);
    if (missing.length) {
      missingByLang[lang] = missing;
      advise(`[${lang}] ${missing.length}/${keys.length} key(s) missing`, missing.join(', '));
    } else {
      console.log(`  PASS  [${lang}] all ${keys.length} keys present`);
    }
  }
}

main().then(() => {
  console.log(`\n${'='.repeat(64)}`);
  console.log(`GATING FAILURES (undefined function / load error): ${failures.length}`);
  console.log(`TRANSLATION ADVISORIES (non-fatal, t() falls back):  ${advisories.length}`);
  if (Object.keys(missingByLang).length) {
    console.log(`\nIncomplete onboarding copy: ${Object.keys(missingByLang).join(', ')}`);
    console.log('t() falls back to the default language, so these render untranslated, not broken.');
  }
  if (failures.length) {
    console.log('\n--- gating failure details ---');
    for (const f of failures) {
      console.log(`\n[${f.label}]\n${(f.error && f.error.stack) || f.error}`);
    }
    process.exit(1);
  }
  console.log('\nNo undefined functions anywhere: imports resolve, every screen renders, mount effects run clean.');
}).catch((error) => {
  console.error('\nHARNESS CRASHED:', (error && error.stack) || error);
  process.exit(2);
});
