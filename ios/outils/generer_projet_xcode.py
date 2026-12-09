"""Génère ios/Dashmade.xcodeproj (format Xcode 16+, objectVersion 77, dossiers synchronisés)."""
import hashlib, os, sys
racine = sys.argv[1]
def ID(nom):
    return hashlib.sha1(("dashmade-v3:" + nom).encode()).hexdigest()[:24].upper()

T_APP, T_WID, T_TEST = ID("target-app"), ID("target-widgets"), ID("target-tests")
PROJ = ID("project")
P_APP, P_WID, P_TEST = ID("prod-app"), ID("prod-widgets"), ID("prod-tests")
S_APP, S_WID, S_TEST = ID("sync-app"), ID("sync-widgets"), ID("sync-tests")
G_MAIN, G_CONF, G_PROD = ID("group-main"), ID("group-config"), ID("group-products")
PKG = ID("pkg-local")
conf_fichiers = [("Dashmade.xcconfig", "text.xcconfig"), ("DashmadeApp-Info.plist", "text.plist.xml"),
                 ("Widgets-Info.plist", "text.plist.xml"),
                 ("DashmadeApp-meteo-OUI.entitlements", "text.plist.entitlements"),
                 ("DashmadeApp-meteo-NON.entitlements", "text.plist.entitlements"),
                 ("Widgets-meteo-OUI.entitlements", "text.plist.entitlements"),
                 ("Widgets-meteo-NON.entitlements", "text.plist.entitlements")]
REF = {n: ID("ref-" + n) for n, _ in conf_fichiers}
XCCONFIG = REF["Dashmade.xcconfig"]
cibles = {"app": T_APP, "wid": T_WID, "test": T_TEST}
DEP = {(c, p): ID(f"dep-{c}-{p}") for c in cibles for p in ("DashmadeKit", "DashmadeUI")}
BF = {(c, p): ID(f"bf-{c}-{p}") for c in cibles for p in ("DashmadeKit", "DashmadeUI")}
BF_EMBED = ID("bf-embed-widgets")
PROXY, TDEP = ID("proxy-widgets"), ID("tdep-widgets")
COPY_EMBED = ID("phase-embed")
PH = {(c, k): ID(f"phase-{c}-{k}") for c in cibles for k in ("src", "fw", "res")}
CFGL = {k: ID("cfglist-" + k) for k in ("proj", "app", "wid", "test")}
CFG = {(k, m): ID(f"cfg-{k}-{m}") for k in ("proj", "app", "wid", "test") for m in ("Debug", "Release")}

def liste(ids, indent=4):
    t = "\t" * indent
    return "(\n" + "".join(f"{t}{i},\n" for i in ids) + "\t" * (indent - 1) + ")"

def reglages(d, indent=4):
    t = "\t" * indent
    lignes = []
    for k in sorted(d):
        v = d[k]
        if isinstance(v, list):
            lignes.append(f"{t}{k} = (\n" + "".join(f"{t}\t{q(x)},\n" for x in v) + f"{t});\n")
        else:
            lignes.append(f"{t}{k} = {q(v)};\n")
    return "{\n" + "".join(lignes) + "\t" * (indent - 1) + "}"

import re
def q(v):
    v = str(v)
    if v == "" or not re.fullmatch(r"[A-Za-z0-9_./]+", v):
        return '"' + v.replace("\\", "\\\\").replace('"', '\\"') + '"'
    return v

commun = {
    "ALWAYS_SEARCH_USER_PATHS": "NO", "ASSETCATALOG_COMPILER_GENERATE_SWIFT_ASSET_SYMBOL_EXTENSIONS": "YES",
    "CLANG_ANALYZER_NONNULL": "YES", "CLANG_CXX_LANGUAGE_STANDARD": "gnu++20", "CLANG_ENABLE_MODULES": "YES",
    "CLANG_ENABLE_OBJC_ARC": "YES", "CLANG_ENABLE_OBJC_WEAK": "YES", "COPY_PHASE_STRIP": "NO",
    "ENABLE_STRICT_OBJC_MSGSEND": "YES", "ENABLE_USER_SCRIPT_SANDBOXING": "YES", "GCC_C_LANGUAGE_STANDARD": "gnu17",
    "GCC_NO_COMMON_BLOCKS": "YES", "IPHONEOS_DEPLOYMENT_TARGET": "26.0", "LOCALIZATION_PREFERS_STRING_CATALOGS": "YES",
    "MTL_FAST_MATH": "YES", "SDKROOT": "iphoneos", "SWIFT_VERSION": "5.0", "TARGETED_DEVICE_FAMILY": "1",
}
proj = {
    "Debug": dict(commun, DEBUG_INFORMATION_FORMAT="dwarf", ENABLE_TESTABILITY="YES", GCC_DYNAMIC_NO_PIC="NO",
                  GCC_OPTIMIZATION_LEVEL="0", GCC_PREPROCESSOR_DEFINITIONS=["DEBUG=1", "$(inherited)"],
                  MTL_ENABLE_DEBUG_INFO="INCLUDE_SOURCE", ONLY_ACTIVE_ARCH="YES",
                  SWIFT_ACTIVE_COMPILATION_CONDITIONS="DEBUG $(inherited)", SWIFT_OPTIMIZATION_LEVEL="-Onone"),
    "Release": dict(commun, DEBUG_INFORMATION_FORMAT="dwarf-with-dsym", ENABLE_NS_ASSERTIONS="NO",
                    MTL_ENABLE_DEBUG_INFO="NO", SWIFT_COMPILATION_MODE="wholemodule", VALIDATE_PRODUCT="YES"),
}
app = {
    "ASSETCATALOG_COMPILER_APPICON_NAME": "AppIcon", "ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME": "AccentColor",
    "CODE_SIGN_ENTITLEMENTS": "Config/DashmadeApp-meteo-$(DASHMADE_METEO).entitlements", "CODE_SIGN_STYLE": "Automatic",
    "CURRENT_PROJECT_VERSION": "1", "ENABLE_PREVIEWS": "YES", "GENERATE_INFOPLIST_FILE": "YES",
    "INFOPLIST_FILE": "Config/DashmadeApp-Info.plist", "INFOPLIST_KEY_CFBundleDisplayName": "DASHMADE",
    "INFOPLIST_KEY_LSApplicationCategoryType": "public.app-category.lifestyle",
    "INFOPLIST_KEY_UIApplicationSceneManifest_Generation": "YES",
    "INFOPLIST_KEY_UIApplicationSupportsIndirectInputEvents": "YES", "INFOPLIST_KEY_UILaunchScreen_Generation": "YES",
    "INFOPLIST_KEY_UISupportedInterfaceOrientations_iPhone": "UIInterfaceOrientationPortrait",
    "LD_RUNPATH_SEARCH_PATHS": ["$(inherited)", "@executable_path/Frameworks"], "MARKETING_VERSION": "3.0",
    "PRODUCT_BUNDLE_IDENTIFIER": "$(DASHMADE_BUNDLE_ID)", "PRODUCT_NAME": "$(TARGET_NAME)",
    "SUPPORTED_PLATFORMS": "iphoneos iphonesimulator", "SUPPORTS_MACCATALYST": "NO",
    "SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD": "NO", "SUPPORTS_XR_DESIGNED_FOR_IPHONE_IPAD": "NO",
    "SWIFT_EMIT_LOC_STRINGS": "YES",
}
wid = {
    "CODE_SIGN_ENTITLEMENTS": "Config/Widgets-meteo-$(DASHMADE_METEO).entitlements", "CODE_SIGN_STYLE": "Automatic",
    "CURRENT_PROJECT_VERSION": "1", "ENABLE_PREVIEWS": "YES", "GENERATE_INFOPLIST_FILE": "YES",
    "INFOPLIST_FILE": "Config/Widgets-Info.plist", "INFOPLIST_KEY_CFBundleDisplayName": "DASHMADE",
    "INFOPLIST_KEY_NSHumanReadableCopyright": "",
    "LD_RUNPATH_SEARCH_PATHS": ["$(inherited)", "@executable_path/Frameworks", "@executable_path/../../Frameworks"],
    "MARKETING_VERSION": "3.0", "PRODUCT_BUNDLE_IDENTIFIER": "$(DASHMADE_WIDGETS_BUNDLE_ID)",
    "PRODUCT_NAME": "$(TARGET_NAME)", "SKIP_INSTALL": "YES", "SUPPORTED_PLATFORMS": "iphoneos iphonesimulator",
    "SWIFT_EMIT_LOC_STRINGS": "YES",
}
test = {
    "CODE_SIGN_STYLE": "Automatic", "CURRENT_PROJECT_VERSION": "1", "GENERATE_INFOPLIST_FILE": "YES",
    "MARKETING_VERSION": "3.0", "PRODUCT_BUNDLE_IDENTIFIER": "$(DASHMADE_BUNDLE_ID).tests",
    "PRODUCT_NAME": "$(TARGET_NAME)", "SUPPORTED_PLATFORMS": "iphoneos iphonesimulator", "SWIFT_EMIT_LOC_STRINGS": "NO",
}

o = []
o.append("// !$*UTF8*$!\n{\n\tarchiveVersion = 1;\n\tclasses = {\n\t};\n\tobjectVersion = 77;\n\tobjects = {\n")
def section(nom, corps):
    o.append(f"\n/* Begin {nom} section */\n" + corps + f"/* End {nom} section */\n")

c = ""
for (cible, prod), i in sorted(BF.items(), key=lambda x: x[1]):
    c += f"\t\t{i} /* {prod} in Frameworks */ = {{isa = PBXBuildFile; productRef = {DEP[(cible, prod)]} /* {prod} */; }};\n"
c += f"\t\t{BF_EMBED} /* DashmadeWidgets.appex in Embed Foundation Extensions */ = {{isa = PBXBuildFile; fileRef = {P_WID} /* DashmadeWidgets.appex */; settings = {{ATTRIBUTES = (RemoveHeadersOnCopy, ); }}; }};\n"
section("PBXBuildFile", c)

section("PBXContainerItemProxy", f"""\t\t{PROXY} /* PBXContainerItemProxy */ = {{
\t\t\tisa = PBXContainerItemProxy;
\t\t\tcontainerPortal = {PROJ} /* Project object */;
\t\t\tproxyType = 1;
\t\t\tremoteGlobalIDString = {T_WID};
\t\t\tremoteInfo = DashmadeWidgets;
\t\t}};
""")

section("PBXCopyFilesBuildPhase", f"""\t\t{COPY_EMBED} /* Embed Foundation Extensions */ = {{
\t\t\tisa = PBXCopyFilesBuildPhase;
\t\t\tbuildActionMask = 2147483647;
\t\t\tdstPath = "";
\t\t\tdstSubfolderSpec = 13;
\t\t\tfiles = (
\t\t\t\t{BF_EMBED} /* DashmadeWidgets.appex in Embed Foundation Extensions */,
\t\t\t);
\t\t\tname = "Embed Foundation Extensions";
\t\t\trunOnlyForDeploymentPostprocessing = 0;
\t\t}};
""")

c = f"\t\t{P_APP} /* DashmadeApp.app */ = {{isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = DashmadeApp.app; sourceTree = BUILT_PRODUCTS_DIR; }};\n"
c += f"\t\t{P_WID} /* DashmadeWidgets.appex */ = {{isa = PBXFileReference; explicitFileType = \"wrapper.app-extension\"; includeInIndex = 0; path = DashmadeWidgets.appex; sourceTree = BUILT_PRODUCTS_DIR; }};\n"
c += f"\t\t{P_TEST} /* DashmadeTests.xctest */ = {{isa = PBXFileReference; explicitFileType = wrapper.cfbundle; includeInIndex = 0; path = DashmadeTests.xctest; sourceTree = BUILT_PRODUCTS_DIR; }};\n"
for n, typ in conf_fichiers:
    c += f"\t\t{REF[n]} /* {n} */ = {{isa = PBXFileReference; lastKnownFileType = {typ}; path = {q(n)}; sourceTree = \"<group>\"; }};\n"
section("PBXFileReference", c)

c = ""
for i, p in ((S_APP, "DashmadeApp"), (S_TEST, "DashmadeTests"), (S_WID, "Widgets")):
    c += f"\t\t{i} /* {p} */ = {{\n\t\t\tisa = PBXFileSystemSynchronizedRootGroup;\n\t\t\tpath = {p};\n\t\t\tsourceTree = \"<group>\";\n\t\t}};\n"
section("PBXFileSystemSynchronizedRootGroup", c)

c = ""
for cible in ("app", "wid", "test"):
    c += f"""\t\t{PH[(cible, 'fw')]} /* Frameworks */ = {{
\t\t\tisa = PBXFrameworksBuildPhase;
\t\t\tbuildActionMask = 2147483647;
\t\t\tfiles = (
\t\t\t\t{BF[(cible, 'DashmadeKit')]} /* DashmadeKit in Frameworks */,
\t\t\t\t{BF[(cible, 'DashmadeUI')]} /* DashmadeUI in Frameworks */,
\t\t\t);
\t\t\trunOnlyForDeploymentPostprocessing = 0;
\t\t}};
"""
section("PBXFrameworksBuildPhase", c)

c = f"""\t\t{G_MAIN} = {{
\t\t\tisa = PBXGroup;
\t\t\tchildren = (
\t\t\t\t{S_APP} /* DashmadeApp */,
\t\t\t\t{S_WID} /* Widgets */,
\t\t\t\t{S_TEST} /* DashmadeTests */,
\t\t\t\t{G_CONF} /* Config */,
\t\t\t\t{G_PROD} /* Products */,
\t\t\t);
\t\t\tsourceTree = "<group>";
\t\t}};
\t\t{G_CONF} /* Config */ = {{
\t\t\tisa = PBXGroup;
\t\t\tchildren = (
""" + "".join(f"\t\t\t\t{REF[n]} /* {n} */,\n" for n, _ in conf_fichiers) + f"""\t\t\t);
\t\t\tpath = Config;
\t\t\tsourceTree = "<group>";
\t\t}};
\t\t{G_PROD} /* Products */ = {{
\t\t\tisa = PBXGroup;
\t\t\tchildren = (
\t\t\t\t{P_APP} /* DashmadeApp.app */,
\t\t\t\t{P_WID} /* DashmadeWidgets.appex */,
\t\t\t\t{P_TEST} /* DashmadeTests.xctest */,
\t\t\t);
\t\t\tname = Products;
\t\t\tsourceTree = "<group>";
\t\t}};
"""
section("PBXGroup", c)

def cible_native(tid, nom, cfgl, phases, deps, sync, cle, prod, prod_nom, typ):
    ph = "".join(f"\t\t\t\t{p},\n" for p in phases)
    dp = "".join(f"\t\t\t\t{d} /* PBXTargetDependency */,\n" for d in deps)
    return f"""\t\t{tid} /* {nom} */ = {{
\t\t\tisa = PBXNativeTarget;
\t\t\tbuildConfigurationList = {cfgl} /* Build configuration list for PBXNativeTarget "{nom}" */;
\t\t\tbuildPhases = (
{ph}\t\t\t);
\t\t\tbuildRules = (
\t\t\t);
\t\t\tdependencies = (
{dp}\t\t\t);
\t\t\tfileSystemSynchronizedGroups = (
\t\t\t\t{sync},
\t\t\t);
\t\t\tname = {nom};
\t\t\tpackageProductDependencies = (
\t\t\t\t{DEP[(cle, 'DashmadeKit')]} /* DashmadeKit */,
\t\t\t\t{DEP[(cle, 'DashmadeUI')]} /* DashmadeUI */,
\t\t\t);
\t\t\tproductName = {nom};
\t\t\tproductReference = {prod} /* {prod_nom} */;
\t\t\tproductType = "{typ}";
\t\t}};
"""
c = cible_native(T_APP, "DashmadeApp", CFGL["app"],
                 [f"{PH[('app','src')]} /* Sources */", f"{PH[('app','fw')]} /* Frameworks */",
                  f"{PH[('app','res')]} /* Resources */", f"{COPY_EMBED} /* Embed Foundation Extensions */"],
                 [TDEP], f"{S_APP} /* DashmadeApp */", "app", P_APP, "DashmadeApp.app", "com.apple.product-type.application")
c += cible_native(T_TEST, "DashmadeTests", CFGL["test"],
                  [f"{PH[('test','src')]} /* Sources */", f"{PH[('test','fw')]} /* Frameworks */", f"{PH[('test','res')]} /* Resources */"],
                  [], f"{S_TEST} /* DashmadeTests */", "test", P_TEST, "DashmadeTests.xctest", "com.apple.product-type.bundle.unit-test")
c += cible_native(T_WID, "DashmadeWidgets", CFGL["wid"],
                  [f"{PH[('wid','src')]} /* Sources */", f"{PH[('wid','fw')]} /* Frameworks */", f"{PH[('wid','res')]} /* Resources */"],
                  [], f"{S_WID} /* Widgets */", "wid", P_WID, "DashmadeWidgets.appex", "com.apple.product-type.app-extension")
section("PBXNativeTarget", c)

section("PBXProject", f"""\t\t{PROJ} /* Project object */ = {{
\t\t\tisa = PBXProject;
\t\t\tattributes = {{
\t\t\t\tBuildIndependentTargetsInParallel = 1;
\t\t\t\tLastSwiftUpdateCheck = 2600;
\t\t\t\tLastUpgradeCheck = 2600;
\t\t\t\tTargetAttributes = {{
\t\t\t\t\t{T_APP} = {{
\t\t\t\t\t\tCreatedOnToolsVersion = 26.0;
\t\t\t\t\t}};
\t\t\t\t\t{T_TEST} = {{
\t\t\t\t\t\tCreatedOnToolsVersion = 26.0;
\t\t\t\t\t}};
\t\t\t\t\t{T_WID} = {{
\t\t\t\t\t\tCreatedOnToolsVersion = 26.0;
\t\t\t\t\t}};
\t\t\t\t}};
\t\t\t}};
\t\t\tbuildConfigurationList = {CFGL['proj']} /* Build configuration list for PBXProject "Dashmade" */;
\t\t\tdevelopmentRegion = fr;
\t\t\thasScannedForEncodings = 0;
\t\t\tknownRegions = (
\t\t\t\tfr,
\t\t\t\tBase,
\t\t\t);
\t\t\tmainGroup = {G_MAIN};
\t\t\tminimizedProjectReferenceProxies = 1;
\t\t\tpackageReferences = (
\t\t\t\t{PKG} /* XCLocalSwiftPackageReference "DashmadeKit" */,
\t\t\t);
\t\t\tpreferredProjectObjectVersion = 77;
\t\t\tproductRefGroup = {G_PROD} /* Products */;
\t\t\tprojectDirPath = "";
\t\t\tprojectRoot = "";
\t\t\ttargets = (
\t\t\t\t{T_APP} /* DashmadeApp */,
\t\t\t\t{T_WID} /* DashmadeWidgets */,
\t\t\t\t{T_TEST} /* DashmadeTests */,
\t\t\t);
\t\t}};
""")

def phase(isa, nom, ident):
    return f"""\t\t{ident} /* {nom} */ = {{
\t\t\tisa = {isa};
\t\t\tbuildActionMask = 2147483647;
\t\t\tfiles = (
\t\t\t);
\t\t\trunOnlyForDeploymentPostprocessing = 0;
\t\t}};
"""
section("PBXResourcesBuildPhase", "".join(phase("PBXResourcesBuildPhase", "Resources", PH[(k, 'res')]) for k in ("app", "test", "wid")))
section("PBXSourcesBuildPhase", "".join(phase("PBXSourcesBuildPhase", "Sources", PH[(k, 'src')]) for k in ("app", "test", "wid")))

section("PBXTargetDependency", f"""\t\t{TDEP} /* PBXTargetDependency */ = {{
\t\t\tisa = PBXTargetDependency;
\t\t\ttarget = {T_WID} /* DashmadeWidgets */;
\t\t\ttargetProxy = {PROXY} /* PBXContainerItemProxy */;
\t\t}};
""")

c = ""
for k, base in (("proj", None), ("app", app), ("wid", wid), ("test", test)):
    for m in ("Debug", "Release"):
        r = proj[m] if k == "proj" else base
        bcr = f"\t\t\tbaseConfigurationReference = {XCCONFIG} /* Dashmade.xcconfig */;\n" if k == "proj" else ""
        c += f"\t\t{CFG[(k, m)]} /* {m} */ = {{\n\t\t\tisa = XCBuildConfiguration;\n{bcr}\t\t\tbuildSettings = {reglages(r)};\n\t\t\tname = {m};\n\t\t}};\n"
section("XCBuildConfiguration", c)

noms = {"proj": 'PBXProject "Dashmade"', "app": 'PBXNativeTarget "DashmadeApp"',
        "wid": 'PBXNativeTarget "DashmadeWidgets"', "test": 'PBXNativeTarget "DashmadeTests"'}
c = ""
for k in ("proj", "app", "wid", "test"):
    c += f"""\t\t{CFGL[k]} /* Build configuration list for {noms[k]} */ = {{
\t\t\tisa = XCConfigurationList;
\t\t\tbuildConfigurations = (
\t\t\t\t{CFG[(k, 'Debug')]} /* Debug */,
\t\t\t\t{CFG[(k, 'Release')]} /* Release */,
\t\t\t);
\t\t\tdefaultConfigurationIsVisible = 0;
\t\t\tdefaultConfigurationName = Release;
\t\t}};
"""
section("XCConfigurationList", c)

section("XCLocalSwiftPackageReference", f"""\t\t{PKG} /* XCLocalSwiftPackageReference "DashmadeKit" */ = {{
\t\t\tisa = XCLocalSwiftPackageReference;
\t\t\trelativePath = DashmadeKit;
\t\t}};
""")
c = ""
for (cible, prod), i in sorted(DEP.items(), key=lambda x: x[1]):
    c += f"\t\t{i} /* {prod} */ = {{\n\t\t\tisa = XCSwiftPackageProductDependency;\n\t\t\tproductName = {prod};\n\t\t}};\n"
section("XCSwiftPackageProductDependency", c)
o.append(f"\t}};\n\trootObject = {PROJ} /* Project object */;\n}}\n")

dossier = os.path.join(racine, "Dashmade.xcodeproj")
os.makedirs(os.path.join(dossier, "project.xcworkspace"), exist_ok=True)
open(os.path.join(dossier, "project.pbxproj"), "w").write("".join(o))
open(os.path.join(dossier, "project.xcworkspace", "contents.xcworkspacedata"), "w").write(
    '<?xml version="1.0" encoding="UTF-8"?>\n<Workspace\n   version = "1.0">\n   <FileRef\n      location = "self:">\n   </FileRef>\n</Workspace>\n')

# Schémas partagés
sch = os.path.join(dossier, "xcshareddata", "xcschemes")
os.makedirs(sch, exist_ok=True)
def ref(tid, produit, nom, conteneur="container:Dashmade.xcodeproj"):
    return f'''<BuildableReference
               BuildableIdentifier = "primary"
               BlueprintIdentifier = "{tid}"
               BuildableName = "{produit}"
               BlueprintName = "{nom}"
               ReferencedContainer = "{conteneur}">
            </BuildableReference>'''
ref_app = ref(T_APP, "DashmadeApp.app", "DashmadeApp")
ref_wid = ref(T_WID, "DashmadeWidgets.appex", "DashmadeWidgets")
ref_test = ref(T_TEST, "DashmadeTests.xctest", "DashmadeTests")
ref_kit = ref("DashmadeKitTests", "DashmadeKitTests", "DashmadeKitTests", "container:DashmadeKit")
open(os.path.join(sch, "DashmadeApp.xcscheme"), "w").write(f'''<?xml version="1.0" encoding="UTF-8"?>
<Scheme
   LastUpgradeVersion = "2600"
   version = "1.7">
   <BuildAction
      parallelizeBuildables = "YES"
      buildImplicitDependencies = "YES"
      buildArchitectures = "Automatic">
      <BuildActionEntries>
         <BuildActionEntry
            buildForTesting = "YES"
            buildForRunning = "YES"
            buildForProfiling = "YES"
            buildForArchiving = "YES"
            buildForAnalyzing = "YES">
            {ref_app}
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      shouldUseLaunchSchemeArgsEnv = "YES"
      shouldAutocreateTestPlan = "YES">
      <Testables>
         <TestableReference
            skipped = "NO"
            parallelizable = "YES">
            {ref_test}
         </TestableReference>
         <TestableReference
            skipped = "NO">
            {ref_kit}
         </TestableReference>
      </Testables>
   </TestAction>
   <LaunchAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      launchStyle = "0"
      useCustomWorkingDirectory = "NO"
      ignoresPersistentStateOnLaunch = "NO"
      debugDocumentVersioning = "YES"
      debugServiceExtension = "internal"
      allowLocationSimulation = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         {ref_app}
      </BuildableProductRunnable>
   </LaunchAction>
   <ProfileAction
      buildConfiguration = "Release"
      shouldUseLaunchSchemeArgsEnv = "YES"
      savedToolIdentifier = ""
      useCustomWorkingDirectory = "NO"
      debugDocumentVersioning = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         {ref_app}
      </BuildableProductRunnable>
   </ProfileAction>
   <AnalyzeAction
      buildConfiguration = "Debug">
   </AnalyzeAction>
   <ArchiveAction
      buildConfiguration = "Release"
      revealArchiveInOrganizer = "YES">
   </ArchiveAction>
</Scheme>
''')
open(os.path.join(sch, "DashmadeWidgets.xcscheme"), "w").write(f'''<?xml version="1.0" encoding="UTF-8"?>
<Scheme
   LastUpgradeVersion = "2600"
   wasCreatedForAppExtension = "YES"
   version = "2.0">
   <BuildAction
      parallelizeBuildables = "YES"
      buildImplicitDependencies = "YES"
      buildArchitectures = "Automatic">
      <BuildActionEntries>
         <BuildActionEntry
            buildForTesting = "YES"
            buildForRunning = "YES"
            buildForProfiling = "YES"
            buildForArchiving = "YES"
            buildForAnalyzing = "YES">
            {ref_wid}
         </BuildActionEntry>
         <BuildActionEntry
            buildForTesting = "YES"
            buildForRunning = "YES"
            buildForProfiling = "YES"
            buildForArchiving = "YES"
            buildForAnalyzing = "YES">
            {ref_app}
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      shouldUseLaunchSchemeArgsEnv = "YES"
      shouldAutocreateTestPlan = "YES">
   </TestAction>
   <LaunchAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = ""
      selectedLauncherIdentifier = "Xcode.IDEFoundation.Launcher.PosixSpawn"
      launchStyle = "0"
      askForAppToLaunch = "Yes"
      useCustomWorkingDirectory = "NO"
      ignoresPersistentStateOnLaunch = "NO"
      debugDocumentVersioning = "YES"
      debugServiceExtension = "internal"
      allowLocationSimulation = "YES"
      launchAutomaticallySubstyle = "2">
      <RemoteRunnable
         runnableDebuggingMode = "2"
         BundleIdentifier = "com.apple.springboard">
         {ref_wid}
      </RemoteRunnable>
      <MacroExpansion>
         {ref_app}
      </MacroExpansion>
      <EnvironmentVariables>
         <EnvironmentVariable
            key = "_XCWidgetKind"
            value = "fr.dashmade.widget.horloge"
            isEnabled = "YES">
         </EnvironmentVariable>
         <EnvironmentVariable
            key = "_XCWidgetDefaultView"
            value = "timeline"
            isEnabled = "YES">
         </EnvironmentVariable>
         <EnvironmentVariable
            key = "_XCWidgetFamily"
            value = "systemSmall"
            isEnabled = "YES">
         </EnvironmentVariable>
      </EnvironmentVariables>
   </LaunchAction>
   <ProfileAction
      buildConfiguration = "Release"
      shouldUseLaunchSchemeArgsEnv = "YES"
      savedToolIdentifier = ""
      useCustomWorkingDirectory = "NO"
      debugDocumentVersioning = "YES"
      askForAppToLaunch = "Yes"
      launchAutomaticallySubstyle = "2">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         {ref_app}
      </BuildableProductRunnable>
   </ProfileAction>
   <AnalyzeAction
      buildConfiguration = "Debug">
   </AnalyzeAction>
   <ArchiveAction
      buildConfiguration = "Release"
      revealArchiveInOrganizer = "YES">
   </ArchiveAction>
</Scheme>
''')
print("généré :", dossier)
