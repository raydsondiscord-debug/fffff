var AUREFFX_ENGINE_VERSION = "2.0.11-rev4";
// Set per Apply by the panel. -1 keeps template labels, 0 removes the label,
// 1..16 chooses the corresponding native After Effects label preference slot.
var AUREFFX_ADJUSTMENT_LABEL = -1;
var AUREFFX_MEDIA_UI_LANGUAGE = "pt";
function aureffxSetMediaUiLanguage(value) {
    AUREFFX_MEDIA_UI_LANGUAGE = String(value || "").toLowerCase() === "pt" ? "pt" : "en";
}
function aureffxMediaPrompt(textPt, textEn) {
    return AUREFFX_MEDIA_UI_LANGUAGE === "pt" ? textPt : textEn;
}
function aureffxSetAdjustmentLabel(value){
    var n=Number(value);
    AUREFFX_ADJUSTMENT_LABEL=(isFinite(n)&&Math.floor(n)===n&&n>=0&&n<=16)?n:-1;
}
function aureffxApplyAdjustmentLabel(layer){
    if(AUREFFX_ADJUSTMENT_LABEL<0||!layer)return;
    try{if(layer.adjustmentLayer===true)layer.label=AUREFFX_ADJUSTMENT_LABEL;}catch(ignoreLabelError){}
}


// ============================================================================
// AUREFFX APPLY TRANSACTIONS
// ----------------------------------------------------------------------------
// Keeps an independent LIFO history of what each Aureffx Apply created. This is
// intentionally separate from After Effects' native Undo because importing an
// AEP as PROJECT can create project items outside the timeline undo transaction.
// The panel's Undo Apply button removes only layers/items created by the latest
// Aureffx Apply, including a newly imported template folder when applicable.
// ============================================================================
var AUREFFX_APPLY_TX = (function () {
    var stack = [];
    try {
        if ($.global.__AUREFFX_APPLY_TX && $.global.__AUREFFX_APPLY_TX.push) stack = $.global.__AUREFFX_APPLY_TX;
        else $.global.__AUREFFX_APPLY_TX = stack;
    } catch (e0) {}

    function objectId(obj) {
        try { return String(obj.id); } catch (e) { return ""; }
    }

    function projectRootId() {
        try { return objectId(app.project.rootFolder); } catch (e) { return ""; }
    }

    function clearIfDifferentProject(rootId) {
        if (!stack.length) return;
        try {
            if (String(stack[stack.length - 1].rootId || "") !== String(rootId || "")) stack.length = 0;
        } catch (e) { stack.length = 0; }
    }

    function snapshot(effectName) {
        var tx = { effect: String(effectName || "Effect"), rootId: projectRootId(), compId: "", layerIds: {}, itemIds: {} };
        var target = null, i, id;
        clearIfDifferentProject(tx.rootId);
        try { target = app.project.activeItem; } catch (e0) { target = null; }
        if (aureffxIsComp(target)) {
            tx.compId = objectId(target);
            for (i = 1; i <= target.numLayers; i++) {
                id = objectId(target.layer(i));
                if (id) tx.layerIds[id] = true;
            }
        }
        try {
            for (i = 1; i <= app.project.numItems; i++) {
                id = objectId(app.project.item(i));
                if (id) tx.itemIds[id] = true;
            }
        } catch (e1) {}
        return tx;
    }

    function findCompById(id) {
        var i, it;
        if (!id) return null;
        try {
            for (i = 1; i <= app.project.numItems; i++) {
                it = app.project.item(i);
                if (aureffxIsComp(it) && objectId(it) === String(id)) return it;
            }
        } catch (e) {}
        return null;
    }

    function findItemById(id) {
        var i, it;
        if (!id) return null;
        try {
            for (i = 1; i <= app.project.numItems; i++) {
                it = app.project.item(i);
                if (objectId(it) === String(id)) return it;
            }
        } catch (e) {}
        return null;
    }

    function collectCreated(tx) {
        var createdLayers = [], createdItems = [], target = findCompById(tx.compId), i, id;
        if (target) {
            for (i = 1; i <= target.numLayers; i++) {
                id = objectId(target.layer(i));
                if (id && !tx.layerIds[id]) createdLayers.push(id);
            }
        }
        try {
            for (i = 1; i <= app.project.numItems; i++) {
                id = objectId(app.project.item(i));
                if (id && !tx.itemIds[id]) createdItems.push(id);
            }
        } catch (e) {}
        return { layers: createdLayers, items: createdItems };
    }

    function removeLayerIds(compId, ids) {
        var target = findCompById(compId), wanted = {}, i, id, removed = 0;
        if (!target) return 0;
        for (i = 0; i < ids.length; i++) wanted[String(ids[i])] = true;
        try {
            for (i = target.numLayers; i >= 1; i--) {
                id = objectId(target.layer(i));
                if (id && wanted[id]) {
                    try { target.layer(i).locked = false; } catch (e0) {}
                    try { target.layer(i).remove(); removed++; } catch (e1) {}
                }
            }
        } catch (e2) {}
        return removed;
    }

    function removeTree(item) {
        var removed = 0, i, child;
        if (!item) return 0;
        try {
            if (item.numItems !== undefined && !aureffxIsComp(item)) {
                for (i = item.numItems; i >= 1; i--) {
                    try { child = item.item(i); } catch (e0) { child = null; }
                    if (child) removed += removeTree(child);
                }
            }
        } catch (e1) {}
        try { item.remove(); removed++; } catch (e2) {}
        return removed;
    }

    function removeItemIds(ids) {
        var created = {}, roots = [], i, item, parentId, removed = 0;
        for (i = 0; i < ids.length; i++) created[String(ids[i])] = true;
        // Remove only the highest created nodes. Removing an imported project
        // folder recursively also removes every created comp/folder beneath it.
        for (i = 0; i < ids.length; i++) {
            item = findItemById(ids[i]);
            if (!item) continue;
            parentId = "";
            try { parentId = objectId(item.parentFolder); } catch (e0) {}
            if (!parentId || !created[parentId]) roots.push(String(ids[i]));
        }
        for (i = roots.length - 1; i >= 0; i--) {
            item = findItemById(roots[i]);
            if (item) removed += removeTree(item);
        }
        return removed;
    }

    function finish(tx, ok) {
        var created;
        if (!tx) return;
        created = collectCreated(tx);
        if (ok) {
            stack.push({ effect: tx.effect, rootId: tx.rootId, compId: tx.compId, layers: created.layers, items: created.items });
            if (stack.length > 50) stack.shift();
        } else {
            // Failed Apply must not leave half-created timeline/project residue.
            removeLayerIds(tx.compId, created.layers);
            removeItemIds(created.items);
        }
    }

    function undoLast() {
        var tx, lr = 0, ir = 0, opened = false;
        if (!app.project) return "ERROR|No project is open.";
        clearIfDifferentProject(projectRootId());
        if (!stack.length) return "ERROR|No Aureffx Apply is available to undo.";
        tx = stack.pop();
        try { app.beginUndoGroup("Aureffx - Undo Apply"); opened = true; } catch (e0) { opened = false; }
        try {
            lr = removeLayerIds(tx.compId, tx.layers || []);
            ir = removeItemIds(tx.items || []);
        } catch (e1) {
            if (opened) { try { app.endUndoGroup(); } catch (e2) {} }
            return "ERROR|" + e1.toString();
        }
        if (opened) { try { app.endUndoGroup(); } catch (e3) {} }
        return "OK|" + tx.effect + "|" + lr + "|" + ir;
    }

    return { snapshot: snapshot, finish: finish, undoLast: undoLast };
})();

function aureffxUndoLastApply() {
    return AUREFFX_APPLY_TX.undoLast();
}


// ============================================================================
// AUREFFX PROFILER + JOURNAL  (instrumentation only - no effect logic here)
// ----------------------------------------------------------------------------
// * Times are EXCLUSIVE: while a nested step runs, the parent step is paused,
//   so the sum of all steps never double counts.
// * begin()/end() are mismatch-safe: end(label) closes every step opened above
//   it, and finish() closes whatever is still open. This is required because the
//   legacy code has many early "app.endUndoGroup(); return ERROR" exits.
// * The journal is PASSIVE: it only records what was created (kind/id/name).
//   Nothing here removes or changes anything. It is the data a later rollback
//   engine will use.
// * Everything is wrapped in try/catch: instrumentation must never break Apply.
// * Kill switch: set AFXP.enabled = false (or $.global.AFXP_DISABLED = true).
// ============================================================================
var AFXP = (function () {
    var P = {};
    P.enabled = false;
    P.missing = [];
    P.isActive = function () { return false; };
    P.topLabel = function () { return ""; };
    P.start = function () { return false; };
    P.begin = function () {};
    P.end = function () {};
    P.reassign = function () {};
    P.track = function () {};
    P.carry = function () {};
    P.abort = function () {};
    P.finish = function (result) { return (result === undefined || result === null) ? "" : String(result); };
    P.beginUndo = function (name) { app.beginUndoGroup(name); };
    P.endUndo = function () { app.endUndoGroup(); };
    return P;
})();

// ExtendScript in some After Effects/CEP environments does not expose the
// browser JSON global. My Effects uses its own safe serializer/parser so
// Selected Layers works consistently on AE 2024+ without depending on JSON.
function aureffxJsonQuote(value) {
    var s = String(value);
    s = s.replace(/\\/g, "\\\\")
         .replace(/\"/g, "\\\"")
         .replace(/\u0008/g, "\\b")
         .replace(/\f/g, "\\f")
         .replace(/\n/g, "\\n")
         .replace(/\r/g, "\\r")
         .replace(/\t/g, "\\t");
    s = s.replace(/[\u0000-\u0007\u000b\u000e-\u001f]/g, function (ch) {
        var hex = ch.charCodeAt(0).toString(16);
        while (hex.length < 4) hex = "0" + hex;
        return "\\u" + hex;
    });
    return "\"" + s + "\"";
}

function aureffxJsonStringify(value) {
    if (value === null) return "null";
    var type = typeof value, i, out, key, encoded;
    if (type === "string") return aureffxJsonQuote(value);
    if (type === "number") return isFinite(value) ? String(value) : "null";
    if (type === "boolean") return value ? "true" : "false";
    if (type === "undefined" || type === "function") return undefined;

    if (value instanceof Array) {
        out = [];
        for (i = 0; i < value.length; i++) {
            encoded = aureffxJsonStringify(value[i]);
            out.push(encoded === undefined ? "null" : encoded);
        }
        return "[" + out.join(",") + "]";
    }

    out = [];
    for (key in value) {
        try {
            if (value.hasOwnProperty && !value.hasOwnProperty(key)) continue;
        } catch (ownErr) {}
        encoded = aureffxJsonStringify(value[key]);
        if (encoded !== undefined) out.push(aureffxJsonQuote(key) + ":" + encoded);
    }
    return "{" + out.join(",") + "}";
}

function aureffxJsonParse(text) {
    var source = String(text || "");
    if (!source) return null;

    // Validate JSON grammar before eval. This keeps parsing compatible with
    // legacy ExtendScript while refusing executable JavaScript expressions.
    var safe = source
        .replace(/\\(?:[\"\\\/bfnrt]|u[0-9a-fA-F]{4})/g, "@")
        .replace(/\"[^\"\\\n\r]*\"|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?/g, "]")
        .replace(/(?:^|:|,)(?:\s*\[)+/g, "");
    if (!/^[\],:{}\s]*$/.test(safe)) throw new Error("Invalid JSON data");
    return eval("(" + source + ")");
}

function aureffxIsComp(x) {
    try { return x && x.numLayers !== undefined && x.frameDuration !== undefined; }
    catch (e) { return false; }
}

function aureffxFindComp(folder, wanted) {
    var i, it, hit;
    if (!folder || folder.numItems === undefined) return null;

    for (i = 1; i <= folder.numItems; i++) {
        it = folder.item(i);

        if (aureffxIsComp(it) && it.name === wanted) return it;

        try {
            if (it.numItems !== undefined) {
                hit = aureffxFindComp(it, wanted);
                if (hit) return hit;
            }
        } catch (e) {}
    }

    return null;
}


function aureffxFindDirectComp(folder, wanted) {
    var i, it;
    if (!folder || folder.numItems === undefined) return null;

    for (i = 1; i <= folder.numItems; i++) {
        it = folder.item(i);
        if (aureffxIsComp(it) && it.name === wanted) return it;
    }

    return null;
}

function aureffxCollectNamedComps(folder, wanted, out) {
    var i, it;
    out = out || [];
    if (!folder || folder.numItems === undefined) return out;

    for (i = 1; i <= folder.numItems; i++) {
        it = folder.item(i);

        if (aureffxIsComp(it) && aureffxNameKey(it.name) === aureffxNameKey(wanted)) {
            out.push(it);
            continue;
        }

        try {
            if (it.numItems !== undefined) aureffxCollectNamedComps(it, wanted, out);
        } catch (e) {}
    }

    return out;
}

function aureffxCompReferencesComp(comp, wantedComp, depth) {
    var i, src;
    depth = depth || 0;
    if (!comp || !wantedComp || depth > 8) return false;
    if (comp === wantedComp) return true;

    for (i = 1; i <= comp.numLayers; i++) {
        try { src = comp.layer(i).source; } catch (srcErr) { src = null; }
        if (!src || !aureffxIsComp(src)) continue;
        if (src === wantedComp) return true;
        if (aureffxCompReferencesComp(src, wantedComp, depth + 1)) return true;
    }

    return false;
}

function aureffxNameKey(value) {
    return String(value || "").replace(/^\s+|\s+$/g, "").toLowerCase();
}

function aureffxCompDirectNamedSourceCount(comp, wantedName) {
    var i, src, count = 0;
    var wanted = aureffxNameKey(wantedName);
    if (!comp || !wanted) return 0;

    for (i = 1; i <= comp.numLayers; i++) {
        try { src = comp.layer(i).source; } catch (e0) { src = null; }
        if (!src || !aureffxIsComp(src)) continue;
        if (aureffxNameKey(src.name) === wanted) count++;
    }
    return count;
}

function aureffxDistortionProStackStats(comp, rotoCompName, instanceFolder) {
    var stats = {
        comp: comp,
        precompCount: 0,
        adjustmentCount: 0,
        totalLayers: 0,
        directRotoCount: 0,
        direct: false,
        score: -1
    };
    var i, layer, src;

    if (!comp) return stats;

    try { stats.direct = comp.parentFolder === instanceFolder; } catch (e0) {}
    stats.directRotoCount = aureffxCompDirectNamedSourceCount(comp, rotoCompName || "Skin rotobrush");

    for (i = 1; i <= comp.numLayers; i++) {
        stats.totalLayers++;
        try {
            layer = comp.layer(i);
            if (layer.adjustmentLayer === true) stats.adjustmentCount++;
        } catch (e1) {}
        try {
            src = comp.layer(i).source;
            if (src && aureffxIsComp(src)) stats.precompCount++;
        } catch (e2) {}
    }

    if (stats.precompCount < 1) return stats;

    // Distortion Pro's final stack is the composition that directly contains the
    // Skin rotobrush instances. Give that structure overwhelming priority over
    // nested comps named Effect (for example a CC asset embedded in the AEP).
    stats.score =
        (stats.directRotoCount * 100000) +
        (stats.direct ? 10000 : 0) +
        (stats.precompCount * 100) +
        (stats.adjustmentCount * 20) +
        stats.totalLayers;

    return stats;
}

function aureffxBestNamedStackComp(folder, wantedName, rotoCompName) {
    var candidates = aureffxCollectNamedComps(folder, wantedName, []);
    var best = null, bestScore = -1, i, stats;

    for (i = 0; i < candidates.length; i++) {
        stats = aureffxDistortionProStackStats(candidates[i], rotoCompName, folder);
        if (stats.score > bestScore) {
            best = candidates[i];
            bestScore = stats.score;
        }
    }
    return best;
}

function aureffxFindDistortionProStackComp(folder, rotoCompName, finalCompName) {
    var wantedFinal = String(finalCompName || "").replace(/^\s+|\s+$/g, "");
    var best;

    // The admin already stores the intended final composition name. Evaluate
    // every comp with that name and pick the one that DIRECTLY contains the most
    // Skin rotobrush layers. This also handles AEPs with duplicate names safely.
    if (wantedFinal) {
        best = aureffxBestNamedStackComp(folder, wantedFinal, rotoCompName);
        if (best) return best;
    }

    // Backward compatibility for older uploaded Distortion Pro templates.
    return aureffxBestNamedStackComp(folder, "Effect", rotoCompName);
}

function aureffxLayerArrayHasSource(arr, comp) {
    var i;
    for (i = 0; i < arr.length; i++) {
        try { if (arr[i] === comp) return true; } catch (e) {}
    }
    return false;
}

function aureffxCollectRotoCompsFromStack(stackComp, rotoCompName) {
    var out = [], i, src;
    var wanted = aureffxNameKey(rotoCompName || "Skin rotobrush");
    if (!stackComp) return out;

    for (i = 1; i <= stackComp.numLayers; i++) {
        try { src = stackComp.layer(i).source; } catch (e0) { src = null; }
        if (!src || !aureffxIsComp(src)) continue;
        if (aureffxNameKey(src.name) !== wanted) continue;
        if (!aureffxLayerArrayHasSource(out, src)) out.push(src);
    }
    return out;
}

function aureffxLastMarkerOnRotoLayers(stackComp, rotoCompName) {
    var i, k, layer, src, marker, t, best = null;
    var wanted = aureffxNameKey(rotoCompName || "Skin rotobrush");
    if (!stackComp) return null;

    for (i = 1; i <= stackComp.numLayers; i++) {
        try {
            layer = stackComp.layer(i);
            src = layer.source;
            if (!src || !aureffxIsComp(src) || aureffxNameKey(src.name) !== wanted) continue;
            marker = layer.property("ADBE Marker") || layer.property("Marker");
            if (!marker) continue;
            for (k = 1; k <= marker.numKeys; k++) {
                t = Number(marker.keyTime(k));
                if (isFinite(t) && (best === null || t > best)) best = t;
            }
        } catch (e0) {}
    }
    return best;
}

function aureffxLastVisibleFrameOnRotoLayers(stackComp, rotoCompName) {
    var i, layer, src, t, best = null;
    var wanted = aureffxNameKey(rotoCompName || "Skin rotobrush");
    if (!stackComp) return null;

    for (i = 1; i <= stackComp.numLayers; i++) {
        try {
            layer = stackComp.layer(i);
            src = layer.source;
            if (!src || !aureffxIsComp(src) || aureffxNameKey(src.name) !== wanted) continue;
            t = Number(layer.outPoint) - Number(stackComp.frameDuration || 0);
            if (isFinite(t) && (best === null || t > best)) best = t;
        } catch (e0) {}
    }
    return best;
}


function aureffxCompDirectlyReferences(comp, wantedComp) {
    var i, src;
    if (!comp || !wantedComp) return false;
    for (i = 1; i <= comp.numLayers; i++) {
        try { src = comp.layer(i).source; } catch (e0) { src = null; }
        if (src === wantedComp) return true;
    }
    return false;
}

function aureffxFindUniqueNamedComp(folder, wantedName) {
    var matches = aureffxCollectNamedComps(folder, wantedName, []);
    if (matches.length === 1) return { comp: matches[0], error: null };
    if (matches.length < 1) return { comp: null, error: "No composition named " + wantedName + " was found in this Distortion Pro template." };
    return { comp: null, error: "Distortion Pro requires exactly one composition named " + wantedName + ". This template contains " + matches.length + "." };
}

function aureffxFindFinalCompForGlow(folder, glowComp, configuredName) {
    var names = [], i, j, candidates, comp;
    var configured = String(configuredName || "").replace(/^\s+|\s+$/g, "");
    var valid = [];

    if (configured) names.push(configured);
    if (aureffxNameKey(configured) !== "effect") names.push("Effect");

    for (i = 0; i < names.length; i++) {
        candidates = aureffxCollectNamedComps(folder, names[i], []);
        valid = [];
        for (j = 0; j < candidates.length; j++) {
            comp = candidates[j];
            if (comp === glowComp) continue;
            if (aureffxCompDirectlyReferences(comp, glowComp)) valid.push(comp);
        }
        if (valid.length === 1) return { comp: valid[0], error: null };
        if (valid.length > 1) {
            return { comp: null, error: "More than one " + names[i] + " composition directly uses Skin glow. Keep only one Distortion Pro final composition." };
        }
    }

    return { comp: null, error: "The Distortion Pro final composition must directly contain the Skin glow composition." };
}

function aureffxFindDistortionProChain(folder, rotoCompName, finalCompName) {
    var rotoName = rotoCompName || "Skin rotobrush";
    var glowName = "Skin glow";
    var rotoState = aureffxFindUniqueNamedComp(folder, rotoName);
    var glowState, finalState;

    if (rotoState.error) return { error: rotoState.error };
    glowState = aureffxFindUniqueNamedComp(folder, glowName);
    if (glowState.error) return { error: glowState.error };

    if (!aureffxCompDirectlyReferences(glowState.comp, rotoState.comp)) {
        return { error: "Skin glow must directly contain the single Skin rotobrush composition." };
    }

    finalState = aureffxFindFinalCompForGlow(folder, glowState.comp, finalCompName || "Effect");
    if (finalState.error) return { error: finalState.error };

    var clipComp = null;
    var clipMatches = aureffxCollectNamedComps(folder, "clip", []);
    var usedClips = [], ci;
    for (ci = 0; ci < clipMatches.length; ci++) {
        if (aureffxCompReferencesComp(finalState.comp, clipMatches[ci], 0)) usedClips.push(clipMatches[ci]);
    }
    if (usedClips.length > 1) {
        return { error: "The Distortion Pro final composition directly uses more than one clip composition. Keep only one." };
    }
    if (usedClips.length === 1) clipComp = usedClips[0];

    return {
        error: null,
        rotoComp: rotoState.comp,
        glowComp: glowState.comp,
        clipComp: clipComp,
        stackComp: finalState.comp,
        rotoName: rotoName,
        glowName: glowName
    };
}

// Distortion Pro clip-only templates are independent of the historical
// Skin rotobrush -> Skin glow -> Effect chain. Never infer a clip from another
// unrelated catalog composition: it must be reachable from the final stack.
function aureffxFindClipOnlyDistortionProTemplate(folder, finalCompName) {
    var clips = aureffxCollectNamedComps(folder, "clip", []);
    if (!clips.length) return null;
    var names = [], configured = String(finalCompName || "").replace(/^\s+|\s+$/g, "");
    if (configured) names.push(configured);
    if (aureffxNameKey(configured) !== "effect") names.push("Effect");
    if (aureffxNameKey(configured) !== "effect 1") names.push("Effect 1");
    var ni, ci, i, j, candidates, candidate, matching, source, reachable, used, branch, found;
    for (ni = 0; ni < names.length; ni++) {
        candidates = aureffxCollectNamedComps(folder, names[ni], []);
        matching = [];
        for (ci = 0; ci < candidates.length; ci++) {
            candidate = candidates[ci];
            used = [];
            for (i = 0; i < clips.length; i++) {
                if (candidate !== clips[i] && aureffxCompReferencesComp(candidate, clips[i], 0)) used.push(clips[i]);
            }
            if (used.length) matching.push({ stackComp: candidate, clips: used });
        }
        if (!matching.length) continue;
        if (matching.length !== 1) return { error: "Distortion Pro has multiple final compositions containing clip. Set one unique Effect composition." };
        found = matching[0];
        if (found.clips.length !== 1) return { error: "Distortion Pro requires exactly one reachable composition named clip in the final Effect." };
        branch = null;
        // A clip can also be referenced through an intermediate precomp. Keep
        // that entire precomp untouched so its effects and time settings survive.
        for (j = 1; j <= found.stackComp.numLayers; j++) {
            source = null;
            try { source = found.stackComp.layer(j).source; } catch (e0) {}
            if (!source || !aureffxIsComp(source)) continue;
            reachable = source === found.clips[0] || aureffxCompReferencesComp(source, found.clips[0], 0);
            if (!reachable) continue;
            if (branch && branch !== source) return { error: "Distortion Pro has more than one precomp path to clip in the final Effect." };
            branch = source;
        }
        if (!branch) return { error: "The final Effect must contain the clip composition through a precomp layer." };
        return { error: null, stackComp: found.stackComp, clipComp: found.clips[0], directSource: branch };
    }
    return { error: "Distortion Pro has a clip composition but no final Effect containing it." };
}

// A new Distortion Pro may put a composition literally named "clip" directly
// under "Effect", at the SAME level as its Adjustment Layers. This is a
// different route from Skin rotobrush -> Skin glow -> Effect. Detect the direct
// layer reference, not merely the existence of a nested clip somewhere in the
// imported project (which may belong to another template).
function aureffxFindDirectClipInEffect(folder, configuredFinalName) {
    var configured = String(configuredFinalName || "").replace(/^\s+|\s+$/g, "");
    var names = [], candidates, ci, i, j, candidate, src, found, hits, matches;
    // AFX Admin historically defaults to "Skin final comp", while the new
    // structure is specifically named Effect. Prefer Effect in that case.
    if (configured && aureffxNameKey(configured) !== "skin final comp") names.push(configured);
    if (aureffxNameKey(configured) !== "effect") names.push("Effect");
    if (aureffxNameKey(configured) !== "effect 1") names.push("Effect 1");
    if (aureffxNameKey(configured) === "skin final comp") names.push(configured);

    for (i = 0; i < names.length; i++) {
        candidates = aureffxCollectNamedComps(folder, names[i], []);
        matches = [];
        for (ci = 0; ci < candidates.length; ci++) {
            candidate = candidates[ci];
            hits = [];
            for (j = 1; j <= candidate.numLayers; j++) {
                src = null;
                try { src = candidate.layer(j).source; } catch (readSourceErr) {}
                if (!src || !aureffxIsComp(src) || aureffxNameKey(src.name) !== "clip") continue;
                if (!aureffxLayerArrayHasSource(hits, src)) hits.push(src);
            }
            if (hits.length > 1) {
                return { error: "Effect references multiple different clip compositions. Use one clip source per Distortion Pro effect." };
            }
            if (hits.length === 1) matches.push({ stackComp: candidate, clipComp: hits[0], directSource: hits[0] });
        }
        if (matches.length > 1) {
            return { error: "Multiple Effect compositions directly contain clip. Leave a single active final Effect composition." };
        }
        if (matches.length === 1) {
            found = matches[0];
            found.error = null;
            found.directClip = true;
            return found;
        }
    }
    return null;
}

// Media slots are defined by the imported AEP itself. The project author may
// name a precomp Clip or Overlay, prefix it with "Media: ", or add a
// composition marker whose comment includes "aureffx:media". Only direct
// precomp layers in the final Effect are candidates. Never treat Skin glow,
// Skin rotobrush, or arbitrary supporting comps as user-input placeholders.
function aureffxMediaSlotType(comp) {
    if (!comp || !aureffxIsComp(comp)) return null;
    var name = aureffxNameKey(comp.name), i, marker, comment;
    if (name === "clip") return "selected";
    if (name === "overlay" || /^media\s*[:_-]\s*\S/.test(name)) return "file";
    try {
        marker = comp.markerProperty;
        if (marker) for (i = 1; i <= marker.numKeys; i++) {
            comment = String(marker.keyValue(i).comment || "").toLowerCase();
            if (comment.indexOf("aureffx:media") >= 0) return "file";
        }
    } catch (markerError) {}
    return null;
}
function aureffxDirectMediaSlots(effectComp) {
    var slots = [], i, j, layer, src, type, duplicate;
    if (!effectComp) return slots;
    for (i = 1; i <= effectComp.numLayers; i++) {
        try { layer = effectComp.layer(i); src = layer.source; } catch (readError) { continue; }
        type = aureffxMediaSlotType(src);
        if (!type) continue;
        duplicate = false;
        for (j = 0; j < slots.length; j++) if (slots[j].comp === src) { duplicate = true; break; }
        if (!duplicate) slots.push({ comp: src, type: type, displayName: src.name, firstLayer: layer });
    }
    return slots;
}
function aureffxFindDirectMediaInEffect(folder, configuredFinalName) {
    var name = aureffxNameKey(configuredFinalName || ""), candidates = [], i, j, found = null, item, slots;
    // Legacy Admin records commonly name Skin final comp but the actual stack
    // is Effect. Prefer it to unrelated nested CC comps named Effect.
    var wanted = [];
    if (name && name !== "skin final comp" && name !== "effect") wanted.push(configuredFinalName);
    wanted.push("Effect");
    if (name === "skin final comp") wanted.push(configuredFinalName);
    for (i = 0; i < wanted.length; i++) {
        candidates = aureffxCollectNamedComps(folder, wanted[i], []);
        for (j = 0; j < candidates.length; j++) {
            item = candidates[j]; slots = aureffxDirectMediaSlots(item);
            if (!slots.length) continue;
            if (found && found.stackComp !== item) return { error: "Multiple Effect compositions contain media slots." };
            found = { stackComp: item, mediaSlots: slots, clipComp: null, directSource: slots[0].comp, error: null };
            var k;
            for (k = 0; k < slots.length; k++) if (slots[k].type === "selected") {
                if (found.clipComp) return { error: "Effect contains more than one Clip source." };
                found.clipComp = slots[k].comp;
                found.directSource = slots[k].comp;
            }
        }
        if (found) return found;
    }
    return null;
}
function aureffxFindMediaPlaceholder(slotComp) {
    var found = [], i, j, layer, source, key, labeled = [], matches = [], firstSource;
    for (i = 1; i <= slotComp.numLayers; i++) {
        layer = slotComp.layer(i); source = null;
        try { source = layer.source; } catch (readError) {}
        if (!source || aureffxIsComp(source)) continue;
        try { if (layer.adjustmentLayer === true || layer.nullLayer === true) continue; } catch (e) {}
        found.push(layer);
        key = aureffxNameKey(layer.name);
        if (key.indexOf("afx media") >= 0 || key.indexOf("placeholder") >= 0 ||
            key === aureffxNameKey(slotComp.name)) labeled.push(layer);
    }
    if (labeled.length) matches = labeled;
    else if (found.length) {
        firstSource = found[0].source;
        for (i = 1; i < found.length; i++) if (found[i].source !== firstSource) return { error: "Multiple possible media placeholders inside " + slotComp.name + ". Name the target layer AFX Media." };
        matches = found;
    }
    if (!matches.length) return { error: "No video or image placeholder inside " + slotComp.name + "." };
    firstSource = matches[0].source;
    for (j = 1; j < matches.length; j++) if (matches[j].source !== firstSource)
        return { error: "Multiple labeled media sources inside " + slotComp.name + ". Use one placeholder source." };
    return { layers: matches, error: null };
}
function aureffxPrepareExternalMediaSlots(stackComp) {
    var slots = aureffxDirectMediaSlots(stackComp), prepared = [], i, slot, targets, file, options, media, j;
    // Preflight ALL file choices before importing or replacing anything. If the
    // user cancels, no existing template layer is modified.
    for (i = 0; i < slots.length; i++) {
        slot = slots[i];
        if (slot.type !== "file") continue;
        targets = aureffxFindMediaPlaceholder(slot.comp);
        if (targets.error) return { error: targets.error };
        file = null;
        try {
            file = File.openDialog(aureffxMediaPrompt("Selecione o arquivo para ", "Select a file for ") + slot.displayName);
        } catch (dialogError) { return { error: "Could not open the media picker for " + slot.displayName + "." }; }
        if (!file) return { error: "Media selection cancelled: " + slot.displayName + "." };
        if (!file.exists) return { error: "File not found for " + slot.displayName + "." };
        prepared.push({ slot: slot, targets: targets.layers, file: file });
    }
    // The AEP's original layer (not a new AVLayer) receives the new footage.
    // This retains its animation, trimming, masks, effects, opacity and timing.
    for (i = 0; i < prepared.length; i++) {
        slot = prepared[i];
        try { options = new ImportOptions(slot.file); media = app.project.importFile(options); }
        catch (importError) { return { error: "Could not import media for " + slot.slot.displayName + ": " + importError }; }
        if (!media) return { error: "Could not import media for " + slot.slot.displayName + "." };
        for (j = 0; j < slot.targets.length; j++) {
            var previouslyLocked = false;
            try { previouslyLocked = slot.targets[j].locked === true; } catch (readLockError) {}
            try {
                if (previouslyLocked) slot.targets[j].locked = false;
                slot.targets[j].replaceSource(media, false);
            } catch (replaceError) {
                try { slot.targets[j].locked = previouslyLocked; } catch (restoreLockError) {}
                return { error: "Could not replace placeholder in " + slot.slot.displayName + ": " + replaceError };
            }
            try { slot.targets[j].locked = previouslyLocked; } catch (restoreLockError2) {}
        }
    }
    return { error: null, count: prepared.length };
}

// Last DISPLAYED frame, not the out-point (which is one frame after it).
// This deliberately ignores marker positions inside the clip composition:
// the user's selected timeline frame must become its exact last frame.
function aureffxClipLastFrameTime(comp) {
    var fd = Number(comp.frameDuration || 0), duration = Number(comp.duration || 0);
    if (!isFinite(fd) || fd <= 0 || !isFinite(duration) || duration <= 0) return null;
    var frameIndex = Math.max(0, Math.ceil(duration / fd - 0.00001) - 1);
    return frameIndex * fd;
}

function aureffxCopySelectedToClipEnd(sourceClip, clipComp, selectedSourceTime, sourceFrame) {
    var clipAnchor = aureffxClipLastFrameTime(clipComp);
    if (clipAnchor === null) return { error: "The clip composition has an invalid duration or frame rate." };
    var original = [], i, layer, placeholder = null;
    for (i = 1; i <= clipComp.numLayers; i++) {
        layer = clipComp.layer(i);
        original.push(layer);
        try { if (!placeholder && layer.source && layer.adjustmentLayer !== true && layer.nullLayer !== true) placeholder = layer; } catch (e0) {}
    }
    var copy = aureffxCopyLayerAndFind(sourceClip, clipComp);
    if (!copy) return { error: "Could not copy the selected video into clip composition." };
    try { copy.locked = false; } catch (e0) {}
    var stretch = Number(copy.stretch || 100) / 100;
    if (!isFinite(stretch) || Math.abs(stretch) < 0.000001) stretch = 1;
    var start = clipAnchor - selectedSourceTime * stretch;
    try { copy.startTime = start; } catch (e1) { return { error: "Could not align the selected video to the last frame of clip." }; }
    var step, observed, diff;
    for (step = 0; step < 4; step++) {
        try {
            if (typeof copy.sourceTimeAtTime !== "function") break;
            observed = Number(copy.sourceTimeAtTime(clipAnchor, false));
            if (!isFinite(observed)) break;
            diff = observed - selectedSourceTime;
            if (Math.abs(diff) < Math.max(0.000001, sourceFrame * 0.01)) break;
            start += diff * stretch;
            copy.startTime = start;
        } catch (checkErr) { break; }
    }
    // Never silently accept a wrong source frame (for example unusual time
    // remapping). Test the actual copied layer, not the source's nominal offset.
    try {
        if (typeof copy.sourceTimeAtTime === "function") {
            observed = Number(copy.sourceTimeAtTime(clipAnchor, false));
            if (isFinite(observed) && Math.abs(observed - selectedSourceTime) > Math.max(0.000001, sourceFrame * 0.5)) {
                copy.remove();
                return { error: "The selected video could not be verified on the last frame of clip." };
            }
        }
    } catch (finalVerifyErr) {}
    // The inserted video must be visible on the exact final frame, including
    // when the selected layer has a large source offset or a negative startTime.
    try { copy.inPoint = Math.max(0, Math.min(start, clipAnchor)); } catch (e2) {}
    try { copy.outPoint = Math.min(Number(clipComp.duration), clipAnchor + Number(clipComp.frameDuration)); } catch (e3) {}
    try {
        if (copy.inPoint > clipAnchor + 0.000001 || copy.outPoint < clipAnchor + Number(clipComp.frameDuration) - 0.000001) {
            copy.remove();
            return { error: "The selected video does not cover the last frame of clip." };
        }
    } catch (coverageErr) {}
    // Preserve the placeholder's stack position so any adjustment layers above
    // it still affect the inserted video rather than being pushed underneath.
    if (placeholder) try { copy.moveBefore(placeholder); } catch (placeErr) {}
    // Remove only the template's footage placeholders; leave adjustment, null,
    // camera and support layers (including their effects/mattes) in clip intact.
    for (i = 0; i < original.length; i++) {
        layer = original[i];
        try {
            if (layer.adjustmentLayer === true || layer.nullLayer === true) continue;
            if (!layer.source) continue;
            layer.locked = false;
            layer.remove();
        } catch (removeOldErr) {}
    }
    return { error: null, layer: copy, anchor: clipAnchor };
}

function aureffxApplyClipOnlyDistortionPro(target, sourceClip, chain, playhead, selectedSourceTime, sourceFrame) {
    var stackComp = chain.stackComp, clipComp = chain.clipComp, i, sourceLayer, source, copiedLayer;
    // Check the final stack before mutating imported footage. Keep dependencies
    // from the template folder; do not blindly discard its nested precomps.
    if (!stackComp || (!clipComp && !chain.mediaSlots) || !aureffxCompReferencesComp(stackComp, chain.directSource, 0)) {
        return "ERROR|The final Distortion Pro Effect does not contain a usable media slot.";
    }
    var sourceAnchor = aureffxLastMarkerOnSpecificSourceLayers(stackComp, chain.directSource);
    if (sourceAnchor === null || !isFinite(sourceAnchor)) sourceAnchor = aureffxLastCompMarkerTime(stackComp);
    if (sourceAnchor === null || !isFinite(sourceAnchor)) sourceAnchor = aureffxLastVisibleFrameOnSpecificSourceLayers(stackComp, chain.directSource);
    if (sourceAnchor === null || !isFinite(sourceAnchor)) sourceAnchor = aureffxClipLastFrameTime(stackComp);
    if (sourceAnchor === null) return "ERROR|Distortion Pro final Effect has no valid time anchor.";
    sourceAnchor = aureffxSnapTimeToFrame(sourceAnchor, stackComp.frameDuration);

    var injection = clipComp ? aureffxCopySelectedToClipEnd(sourceClip, clipComp, selectedSourceTime, sourceFrame)
                             : { error: null, anchor: sourceAnchor };
    if (injection.error) return "ERROR|" + injection.error;
    var delta = playhead - sourceAnchor;
    var links = aureffxCaptureStackLinks(stackComp);
    var copiedBySourceIndex = [], copied = [];
    for (i = 1; i <= stackComp.numLayers; i++) {
        sourceLayer = stackComp.layer(i);
        copiedBySourceIndex[i - 1] = null;
        if (aureffxLooksLikeForeignCatalogLayer(sourceLayer)) continue;
        source = null;
        try { source = sourceLayer.source; } catch (e0) {}
        // Foreign catalog layers are excluded, but legitimate nested supporting
        // comps must be copied for clip-driven Distortion Pro effects.
        copiedLayer = aureffxCopyLayerAndFind(sourceLayer, target);
        if (!copiedLayer) return "ERROR|Could not copy clip-driven Distortion Pro layer " + i + ".";
        try { copiedLayer.locked = false; } catch (e1) {}
        aureffxRestoreLayerVisualState(sourceLayer, copiedLayer);
        aureffxShiftLayer(copiedLayer, delta);
        copiedBySourceIndex[i - 1] = copiedLayer;
        copied.push(copiedLayer);
    }
    if (!copied.length) return "ERROR|No valid Distortion Pro layers were found in Effect.";
    aureffxOrderAboveLayer(copied, sourceClip);
    aureffxRestoreStackLinksMapped(copiedBySourceIndex, links);
    // The native adjustment-layer refresh is required only if this template
    // has adjustment layers above its clip-bearing direct precomp.
    var hasUpperAdjustments = false, anchorLayerIndex = 0, actualLayer;
    for (i = 1; i <= stackComp.numLayers; i++) {
        actualLayer = stackComp.layer(i);
        try { if (actualLayer.source === chain.directSource && !anchorLayerIndex) anchorLayerIndex = i; } catch (e2) {}
    }
    if (anchorLayerIndex > 0) for (i = 1; i < anchorLayerIndex; i++) {
        try { if (stackComp.layer(i).adjustmentLayer === true) hasUpperAdjustments = true; } catch (e3) {}
    }
    if (hasUpperAdjustments) {
        var refreshed = aureffxRefreshDistortionProUpperAdjustments(target, stackComp, copiedBySourceIndex, chain.directSource, sourceClip);
        if (refreshed < 0) return "ERROR|Could not rebuild the clip-driven Distortion Pro adjustment layers.";
        copied = [];
        for (i = 0; i < copiedBySourceIndex.length; i++) if (copiedBySourceIndex[i]) copied.push(copiedBySourceIndex[i]);
    }
    aureffxRestoreSingleSelection(target, sourceClip);
    target.time = playhead;
    return "OK|" + copied.length + "|" + playhead + "|" + sourceAnchor + "|" + injection.anchor + "|" + delta + "|clip";
}

function aureffxLastMarkerOnSpecificSourceLayers(stackComp, wantedComp) {
    var i, k, layer, marker, t, best = null;
    if (!stackComp || !wantedComp) return null;
    for (i = 1; i <= stackComp.numLayers; i++) {
        try {
            layer = stackComp.layer(i);
            if (layer.source !== wantedComp) continue;
            marker = layer.property("ADBE Marker") || layer.property("Marker");
            if (!marker) continue;
            for (k = 1; k <= marker.numKeys; k++) {
                t = Number(marker.keyTime(k));
                if (isFinite(t) && (best === null || t > best)) best = t;
            }
        } catch (e0) {}
    }
    return best;
}

function aureffxLastVisibleFrameOnSpecificSourceLayers(stackComp, wantedComp) {
    var i, layer, t, best = null;
    if (!stackComp || !wantedComp) return null;
    for (i = 1; i <= stackComp.numLayers; i++) {
        try {
            layer = stackComp.layer(i);
            if (layer.source !== wantedComp) continue;
            t = Number(layer.outPoint) - Number(stackComp.frameDuration || 0);
            if (isFinite(t) && (best === null || t > best)) best = t;
        } catch (e0) {}
    }
    return best;
}

function aureffxLooksLikeForeignCatalogLayer(layer) {
    var name = "", srcName = "", key;
    try { name = aureffxNameKey(layer.name); } catch (e0) {}
    try { if (layer.source) srcName = aureffxNameKey(layer.source.name); } catch (e1) {}
    key = name + "|" + srcName;

    // A Distortion Pro template should contain its adjustment layers and Skin
    // rotobrush/precomp support. Standalone catalog effects named CC/CRT/etc are
    // never valid members of this stack and are blocked from leaking across
    // categories if an uploaded AEP happens to contain an unrelated comp.
    return /(^|\|)(cc|crt|transition|shake|distortion)\s*[-_ ]*\d+(\||$)/i.test(key);
}



function aureffxIsFolder(x) {
    try {
        return x && x.numItems !== undefined && !aureffxIsComp(x);
    } catch (e) {
        return false;
    }
}

function aureffxFindDirectFolder(parent, wanted) {
    var i, it;

    if (!parent || parent.numItems === undefined) return null;

    for (i = 1; i <= parent.numItems; i++) {
        it = parent.item(i);

        if (aureffxIsFolder(it) && it.name === wanted) return it;
    }

    return null;
}

function aureffxGetLibraryRoot() {
    var projectRoot = app.project.rootFolder;
    var root = aureffxFindDirectFolder(projectRoot, "Aureffx");

    if (!root) {
        root = app.project.items.addFolder("Aureffx");

        try { root.parentFolder = projectRoot; } catch (e0) {}
    }

    return root;
}

function aureffxGetEffectContainer(effectKey, effectName) {
    var root = aureffxGetLibraryRoot();
    // Use the catalog display name in the AE Project panel. The UUID remains
    // an internal identifier only and must never leak into the visible folder name.
    var stableKey = String(effectName || effectKey || "Effect");
    var folder = aureffxFindDirectFolder(root, stableKey);

    if (!folder) {
        folder = app.project.items.addFolder(stableKey);

        try { folder.parentFolder = root; } catch (e0) {}
    }

    return folder;
}


function aureffxResolveTemplateFile(extensionPath, templatePath) {
    var direct = new File(templatePath);
    if (direct.exists) return direct;
    return new File(extensionPath + "/" + templatePath);
}

function aureffxImportProjectAsFolder(templateFile, parentFolder, folderName) {
    var opts = new ImportOptions(templateFile);
    opts.importAs = ImportAsType.PROJECT;
    var rqBefore = 0, rqRemoved = 0, rqCleanupMs = 0;
    var suppressing = false, imported = null, importErr = null;
    try { rqBefore = app.project.renderQueue.numItems; } catch (rqCountErr) { rqBefore = 0; }

    // Missing third-party plugins must not stop the scripted import with modal
    // dialogs. This also gives AE the quietest possible import path for the A/B test.
    try { app.beginSuppressDialogs(); suppressing = true; } catch (suppressErr) { suppressing = false; }
    var started = new Date().getTime();
    try { imported = app.project.importFile(opts); } catch (e0) { importErr = e0; }
    var importMs = new Date().getTime() - started;
    if (suppressing) { try { app.endSuppressDialogs(false); } catch (endSuppressErr) {} }

    if (importErr) return { error: importErr.toString(), importMs: importMs, organizeMs: 0, rqCleanupMs: 0, rqRemoved: 0 };
    if (!imported) return { error: "Import failed", importMs: importMs, organizeMs: 0, rqCleanupMs: 0, rqRemoved: 0 };

    // Effect templates must never add jobs to the user's Render Queue. Remove only
    // queue items created by this import, leaving every pre-existing item intact.
    var rqStarted = new Date().getTime();
    try {
        while (app.project.renderQueue.numItems > rqBefore) {
            app.project.renderQueue.item(app.project.renderQueue.numItems).remove();
            rqRemoved++;
        }
    } catch (rqRemoveErr) {}
    rqCleanupMs = new Date().getTime() - rqStarted;

    // Keep the imported project folder intact. Moving every imported item one by
    // one forces After Effects to refresh project relationships repeatedly and
    // can turn a small Apply into a 10-30 second UI freeze on real projects.
    // All Aureffx find helpers are recursive, so flattening is unnecessary.
    var organizeStarted = new Date().getTime();
    try {
        imported.name = String(folderName || imported.name || "Source");
        imported.parentFolder = parentFolder;
    } catch (organizeErr) {
        return { error: organizeErr.toString(), importMs: importMs, organizeMs: new Date().getTime() - organizeStarted, rqCleanupMs: rqCleanupMs, rqRemoved: rqRemoved };
    }

    return { folder: imported, importMs: importMs, organizeMs: new Date().getTime() - organizeStarted, rqCleanupMs: rqCleanupMs, rqRemoved: rqRemoved };
}

function aureffxGetCachedTemplate(extensionPath, effectKey, effectName, templateRelativePath) {
    var root = aureffxGetLibraryRoot();
    var stableKey = String(effectName || effectKey || "Effect");
    var folder = aureffxFindDirectFolder(root, stableKey);

    // Reuse assets already imported in this AE project.
    if (folder && folder.numItems > 0) {
        return { folder: folder, cached: true, importMs: 0, organizeMs: 0 };
    }

    // Remove an empty placeholder left by an interrupted/older import. The new
    // importer uses the imported project folder itself as the effect container.
    if (folder) {
        try { folder.remove(); } catch (removeEmptyErr) {}
    }

    var tpl = aureffxResolveTemplateFile(extensionPath, templateRelativePath);
    if (!tpl.exists) return { error: "Template not found: " + tpl.fsName };

    var importedState = aureffxImportProjectAsFolder(tpl, root, stableKey);
    if (importedState.error || !importedState.folder) {
        return { error: "Could not import template: " + tpl.fsName + (importedState.error ? " · " + importedState.error : "") };
    }

    return {
        folder: importedState.folder,
        cached: false,
        importMs: importedState.importMs || 0,
        organizeMs: importedState.organizeMs || 0
    };
}

function aureffxNextInstanceFolder(effectKey, effectName) {
    var effectFolder = aureffxGetEffectContainer(effectKey, effectName);
    var i, n, name, folder;

    n = 1;

    while (true) {
        name = "Instance " + n;
        folder = aureffxFindDirectFolder(effectFolder, name);

        if (!folder) break;

        n++;
    }

    folder = app.project.items.addFolder(name);

    try { folder.parentFolder = effectFolder; } catch (e0) {}

    return folder;
}

function aureffxImportTemplateInstance(extensionPath, effectKey, effectName, templateRelativePath) {
    var tpl = aureffxResolveTemplateFile(extensionPath, templateRelativePath);
    if (!tpl.exists) return { error: "Template not found: " + tpl.fsName };

    var effectFolder = aureffxGetEffectContainer(effectKey, effectName);
    var n = 1, instanceName;
    while (true) {
        instanceName = "Instance " + n;
        if (!aureffxFindDirectFolder(effectFolder, instanceName)) break;
        n++;
    }

    var importedState = aureffxImportProjectAsFolder(tpl, effectFolder, instanceName);
    if (importedState.error || !importedState.folder) {
        return { error: "Could not import template: " + tpl.fsName + (importedState.error ? " · " + importedState.error : "") };
    }

    return {
        folder: importedState.folder,
        cached: false,
        importMs: importedState.importMs || 0,
        organizeMs: importedState.organizeMs || 0
    };
}

function aureffxSnapshotLayers(comp) {
    var out = [];
    var i;

    for (i = 1; i <= comp.numLayers; i++) out.push(comp.layer(i));

    return out;
}

function aureffxLayerInArray(arr, layer) {
    var i, existingId = null, candidateId = null;

    try { candidateId = layer.id; } catch (candidateIdErr) { candidateId = null; }

    for (i = 0; i < arr.length; i++) {
        try {
            if (arr[i] === layer) return true;
        } catch (e0) {}

        // Some AE builds can hand ExtendScript a different wrapper object after
        // a layer-index change. Layer.id is stable for an existing layer and is
        // therefore a safe fallback for recognizing the pre-copy timeline.
        if (candidateId !== null && candidateId !== undefined) {
            try {
                existingId = arr[i].id;
                if (existingId === candidateId) return true;
            } catch (e1) {}
        }
    }

    return false;
}


function aureffxSnapshotLayerIdentity(comp) {
    var state = { ids: {}, refs: [], count: 0, hasIds: false };
    var i, layer, id;

    if (!comp) return state;
    try { state.count = comp.numLayers; } catch (countErr) { state.count = 0; }

    for (i = 1; i <= state.count; i++) {
        try { layer = comp.layer(i); } catch (layerErr) { layer = null; }
        if (!layer) continue;

        id = null;
        try { id = layer.id; } catch (idErr) { id = null; }
        if (id !== null && id !== undefined) {
            state.ids["$" + String(id)] = true;
            state.hasIds = true;
        } else {
            state.refs.push(layer);
        }
    }

    return state;
}

function aureffxLayerExisted(snapshot, layer) {
    var id = null, i;
    if (!snapshot || !layer) return false;

    try { id = layer.id; } catch (idErr) { id = null; }
    if (id !== null && id !== undefined && snapshot.hasIds) {
        return snapshot.ids["$" + String(id)] === true;
    }

    for (i = 0; i < snapshot.refs.length; i++) {
        try { if (snapshot.refs[i] === layer) return true; } catch (refErr) {}
    }

    return false;
}

function aureffxDeselectCurrentLayers(comp) {
    var selected, i;
    if (!comp) return;
    try {
        selected = comp.selectedLayers;
        for (i = 0; i < selected.length; i++) {
            try { selected[i].selected = false; } catch (deselectErr) {}
        }
    } catch (selectionErr) {}
}

var AUREFFX_DUPLICATE_COMMAND_ID = 0;

function aureffxRestoreSingleSelection(comp, layer) {
    if (!comp) return;
    try {
        aureffxDeselectCurrentLayers(comp);
        if (layer) layer.selected = true;
    } catch (e) {}
}
function aureffxDuplicateCommandId() {
    var found = 0;
    if (AUREFFX_DUPLICATE_COMMAND_ID > 0) return AUREFFX_DUPLICATE_COMMAND_ID;
    try { found = app.findMenuCommandId("Duplicate"); } catch (findErr) { found = 0; }
    AUREFFX_DUPLICATE_COMMAND_ID = found && found > 0 ? found : 2080;
    return AUREFFX_DUPLICATE_COMMAND_ID;
}

function aureffxCopyLayerAndFind(srcLayer, targetComp) {
    // AE 26 can change copyToComp insertion behavior when the destination has a
    // selected layer. Placement is handled by Aureffx AFTER copying, so clear
    // selection first. This keeps the fast top-insertion path deterministic and
    // prevents selected-clip Applies from failing with "Could not identify...".
    var oldCount = 0, oldTop = null, oldTopId = null, candidate = null, candidateId = null;
    var hadSelection = false, before = null, selectedAfter = null, i = 0;

    try { oldCount = targetComp.numLayers; } catch (countErr) { oldCount = 0; }
    if (oldCount > 0) {
        try { oldTop = targetComp.layer(1); } catch (topRefErr) { oldTop = null; }
        try { oldTopId = oldTop ? oldTop.id : null; } catch (topIdErr) { oldTopId = null; }
    }

    try { hadSelection = targetComp.selectedLayers && targetComp.selectedLayers.length > 0; } catch (selErr) { hadSelection = false; }
    // Snapshot only when a pre-existing selection is present. That is the host
    // edge case we need to defend against; avoiding snapshots on normal copies
    // keeps the 0.2-0.3s cached Apply performance from v2 fast path.
    if (hadSelection) {
        try { before = aureffxSnapshotLayerIdentity(targetComp); } catch (snapErr) { before = null; }
    }

    aureffxDeselectCurrentLayers(targetComp);
    srcLayer.copyToComp(targetComp);

    try {
        if (targetComp.numLayers !== oldCount + 1) return null;

        candidate = targetComp.layer(1);
        if (candidate) {
            if (oldCount === 0) {
                try { candidate.selected = false; } catch (d0) {}
                aureffxApplyAdjustmentLabel(candidate);
                return candidate;
            }
            try { candidateId = candidate.id; } catch (idErr) { candidateId = null; }
            if (candidate !== oldTop && !(oldTopId !== null && candidateId !== null && candidateId === oldTopId)) {
                try { candidate.selected = false; } catch (d1) {}
                aureffxApplyAdjustmentLabel(candidate);
                return candidate;
            }
        }

        // Defensive fallback for hosts/templates that still insert elsewhere.
        // Because a snapshot is taken only for the selected-layer edge case,
        // this scan is rare and does not reintroduce the old O(n) hot path.
        if (before) {
            for (i = 1; i <= targetComp.numLayers; i++) {
                try { candidate = targetComp.layer(i); } catch (layerErr) { candidate = null; }
                if (candidate && !aureffxLayerExisted(before, candidate)) {
                    try { candidate.selected = false; } catch (d2) {}
                    aureffxApplyAdjustmentLabel(candidate);
                    return candidate;
                }
            }
        }

        // Some AE builds select the newly copied layer. Since Aureffx cleared
        // destination selection immediately before copyToComp, this is safe as a
        // last-resort identity signal.
        try { selectedAfter = targetComp.selectedLayers; } catch (selectedErr) { selectedAfter = null; }
        if (selectedAfter && selectedAfter.length === 1) {
            candidate = selectedAfter[0];
            try { candidate.selected = false; } catch (d3) {}
            aureffxApplyAdjustmentLabel(candidate);
            return candidate;
        }
    } catch (e0) {}

    return null;
}

function aureffxShiftLayer(layer, delta) {
    var oldStart, oldIn, oldOut, expectedIn, expectedOut, eps;

    eps = 0.000001;

    try { oldStart = layer.startTime; } catch (e0) { oldStart = null; }
    try { oldIn = layer.inPoint; } catch (e1) { oldIn = null; }
    try { oldOut = layer.outPoint; } catch (e2) { oldOut = null; }

    if (oldStart !== null) {
        try { layer.startTime = oldStart + delta; } catch (e3) {}
    }

    // Different AE builds can treat startTime assignment differently.
    // Force the visible trim to the requested destination only if AE did not
    // already move it together with startTime.
    if (oldIn !== null) {
        expectedIn = oldIn + delta;

        try {
            if (Math.abs(layer.inPoint - expectedIn) > eps) layer.inPoint = expectedIn;
        } catch (e4) {}
    }

    if (oldOut !== null) {
        expectedOut = oldOut + delta;

        try {
            if (Math.abs(layer.outPoint - expectedOut) > eps) layer.outPoint = expectedOut;
        } catch (e5) {}
    }
}

function aureffxOrderAtTop(copiedLayers) {
    var i;

    // Explicit ordering: source layer 1 becomes top, source layer 2 second, etc.
    for (i = copiedLayers.length - 1; i >= 0; i--) {
        try { copiedLayers[i].moveToBeginning(); } catch (e) {}
    }
}

function aureffxOrderAboveLayer(copiedLayers, referenceLayer) {
    var i;

    // Place the whole copied block immediately above the selected source layer,
    // preserving source top-to-bottom order.
    for (i = 0; i < copiedLayers.length; i++) {
        try { copiedLayers[i].moveBefore(referenceLayer); } catch (e) {}
    }
}


function aureffxSnapTimeToFrame(timeValue, frameDuration) {
    var t = Number(timeValue), fd = Number(frameDuration);
    if (!isFinite(t)) return 0;
    if (!isFinite(fd) || fd <= 0) return t;
    return Math.round(t / fd) * fd;
}

function aureffxCollectLayerIndexRefs(group, path, out) {
    var i, prop, nextPath, value, input, stage;
    out = out || [];
    path = path || [];

    if (!group || group.numProperties === undefined) return out;

    for (i = 1; i <= group.numProperties; i++) {
        try { prop = group.property(i); } catch (e0) { prop = null; }
        if (!prop) continue;

        nextPath = path.slice(0);
        nextPath.push(i);

        try {
            if (prop.propertyType === PropertyType.PROPERTY) {
                if (prop.propertyValueType === PropertyValueType.LAYER_INDEX) {
                    value = Number(prop.value);
                    if (isFinite(value) && value > 0) {
                        stage = null;
                        try {
                            input = prop.inputLayerAndStage;
                            if (input && input.length > 1 && isFinite(Number(input[1]))) stage = Number(input[1]);
                        } catch (inputErr) {}
                        out.push({ path: nextPath, sourceIndex: value, stage: stage });
                    }
                }
            } else if (prop.numProperties !== undefined) {
                aureffxCollectLayerIndexRefs(prop, nextPath, out);
            }
        } catch (e1) {}
    }

    return out;
}

function aureffxPropertyAtPath(layer, path) {
    var current = layer, i;
    for (i = 0; i < path.length; i++) {
        try { current = current.property(path[i]); } catch (e) { return null; }
        if (!current) return null;
    }
    return current;
}

function aureffxCaptureStackLinks(comp) {
    var out = [], i, layer, meta, parent, matte;

    for (i = 1; i <= comp.numLayers; i++) {
        layer = comp.layer(i);
        meta = {
            parentIndex: 0,
            matteIndex: 0,
            matteType: null,
            layerRefs: [],
            locked: false
        };

        try {
            parent = layer.parent;
            if (parent && parent.containingComp === comp) meta.parentIndex = parent.index;
        } catch (parentErr) {}

        try {
            if (layer.hasTrackMatte === true) {
                matte = layer.trackMatteLayer;
                if (matte && matte.containingComp === comp) {
                    meta.matteIndex = matte.index;
                    meta.matteType = layer.trackMatteType;
                }
            }
        } catch (matteErr) {}

        try { meta.locked = layer.locked === true; } catch (lockErr) {}
        try { meta.layerRefs = aureffxCollectLayerIndexRefs(layer, [], []); } catch (refsErr) { meta.layerRefs = []; }
        out.push(meta);
    }

    return out;
}

function aureffxRestoreLayerVisualState(sourceLayer, copiedLayer) {
    // copyToComp normally keeps these values, but explicitly restoring the render
    // switches prevents a collected Distortion Pro stack from losing the blend /
    // collapse behavior that makes multiple Skin rotobrush instances composite.
    try { copiedLayer.enabled = sourceLayer.enabled; } catch (e0) {}
    try { copiedLayer.solo = sourceLayer.solo; } catch (e1) {}
    try { copiedLayer.shy = sourceLayer.shy; } catch (e2) {}
    try { copiedLayer.guideLayer = sourceLayer.guideLayer; } catch (e3) {}
    try { copiedLayer.threeDLayer = sourceLayer.threeDLayer; } catch (e4) {}
    try { copiedLayer.collapseTransformation = sourceLayer.collapseTransformation; } catch (e5) {}
    try { copiedLayer.preserveTransparency = sourceLayer.preserveTransparency; } catch (e6) {}
    try { copiedLayer.motionBlur = sourceLayer.motionBlur; } catch (e7) {}
    try { copiedLayer.frameBlending = sourceLayer.frameBlending; } catch (e8) {}
    try { copiedLayer.frameBlendingType = sourceLayer.frameBlendingType; } catch (e9) {}
    try { copiedLayer.blendingMode = sourceLayer.blendingMode; } catch (e10) {}
    try { copiedLayer.quality = sourceLayer.quality; } catch (e11) {}
}

function aureffxRestoreStackLinks(sourceComp, copiedLayers, links) {
    var i, j, meta, dst, mapped, ref, prop;

    // Parent links first. setParentWithJump preserves the source layer's local
    // transform values, which is what a copied template hierarchy expects.
    for (i = 0; i < copiedLayers.length; i++) {
        meta = links[i];
        dst = copiedLayers[i];
        if (!meta || !dst) continue;

        if (meta.parentIndex > 0 && meta.parentIndex <= copiedLayers.length) {
            mapped = copiedLayers[meta.parentIndex - 1];
            try {
                if (typeof dst.setParentWithJump === "function") dst.setParentWithJump(mapped);
                else dst.parent = mapped;
            } catch (parentErr) {}
        }
    }

    // AE can lose cross-layer Track Matte links when layers are copied between
    // comps one at a time. Rebuild them against the copied block.
    for (i = 0; i < copiedLayers.length; i++) {
        meta = links[i];
        dst = copiedLayers[i];
        if (!meta || !dst) continue;

        if (meta.matteIndex > 0 && meta.matteIndex <= copiedLayers.length) {
            mapped = copiedLayers[meta.matteIndex - 1];
            try {
                if (typeof dst.setTrackMatte === "function") dst.setTrackMatte(mapped, meta.matteType);
                else if (meta.matteType !== null) dst.trackMatteType = meta.matteType;
            } catch (matteErr) {}
        }
    }

    // Effects such as Set Matte / Layer Control store another layer as a numeric
    // layer-index property. After copyToComp those indexes can point at unrelated
    // layers in the user's edit. Remap every such reference to the corresponding
    // newly-copied Distortion Pro layer.
    for (i = 0; i < copiedLayers.length; i++) {
        meta = links[i];
        dst = copiedLayers[i];
        if (!meta || !dst || !meta.layerRefs) continue;

        for (j = 0; j < meta.layerRefs.length; j++) {
            ref = meta.layerRefs[j];
            if (!ref || ref.sourceIndex < 1 || ref.sourceIndex > copiedLayers.length) continue;
            mapped = copiedLayers[ref.sourceIndex - 1];
            if (!mapped) continue;

            prop = aureffxPropertyAtPath(dst, ref.path);
            if (!prop) continue;

            try {
                if (ref.stage !== null && typeof prop.setInputLayerAndStage === "function") {
                    prop.setInputLayerAndStage(mapped.index, ref.stage);
                } else {
                    prop.setValue(mapped.index);
                }
            } catch (refErr) {}
        }
    }

    // Restore the original lock state only after all placement/link repairs.
    for (i = 0; i < copiedLayers.length; i++) {
        meta = links[i];
        if (!meta || !copiedLayers[i]) continue;
        try { copiedLayers[i].locked = meta.locked === true; } catch (lockErr) {}
    }
}


function aureffxRestoreStackLinksMapped(copiedBySourceIndex, links) {
    var i, j, meta, dst, mapped, ref, prop;

    for (i = 0; i < copiedBySourceIndex.length; i++) {
        meta = links[i];
        dst = copiedBySourceIndex[i];
        if (!meta || !dst) continue;

        if (meta.parentIndex > 0 && meta.parentIndex <= copiedBySourceIndex.length) {
            mapped = copiedBySourceIndex[meta.parentIndex - 1];
            if (mapped) {
                try {
                    if (typeof dst.setParentWithJump === "function") dst.setParentWithJump(mapped);
                    else dst.parent = mapped;
                } catch (parentErr) {}
            }
        }
    }

    for (i = 0; i < copiedBySourceIndex.length; i++) {
        meta = links[i];
        dst = copiedBySourceIndex[i];
        if (!meta || !dst) continue;

        if (meta.matteIndex > 0 && meta.matteIndex <= copiedBySourceIndex.length) {
            mapped = copiedBySourceIndex[meta.matteIndex - 1];
            if (mapped) {
                try {
                    if (typeof dst.setTrackMatte === "function") dst.setTrackMatte(mapped, meta.matteType);
                    else if (meta.matteType !== null) dst.trackMatteType = meta.matteType;
                } catch (matteErr) {}
            }
        }
    }

    for (i = 0; i < copiedBySourceIndex.length; i++) {
        meta = links[i];
        dst = copiedBySourceIndex[i];
        if (!meta || !dst || !meta.layerRefs) continue;

        for (j = 0; j < meta.layerRefs.length; j++) {
            ref = meta.layerRefs[j];
            if (!ref || ref.sourceIndex < 1 || ref.sourceIndex > copiedBySourceIndex.length) continue;
            mapped = copiedBySourceIndex[ref.sourceIndex - 1];
            if (!mapped) continue;
            prop = aureffxPropertyAtPath(dst, ref.path);
            if (!prop) continue;

            try {
                if (ref.stage !== null && typeof prop.setInputLayerAndStage === "function") {
                    prop.setInputLayerAndStage(mapped.index, ref.stage);
                } else {
                    prop.setValue(mapped.index);
                }
            } catch (refErr) {}
        }
    }

    for (i = 0; i < copiedBySourceIndex.length; i++) {
        meta = links[i];
        dst = copiedBySourceIndex[i];
        if (!meta || !dst) continue;
        try { dst.locked = meta.locked === true; } catch (lockErr) {}
    }
}

function aureffxApplyEffect(extensionPath, effectKey, effectName, templateRelativePath, sourceCompName, anchor) {
    if (!app.project) return "ERROR|No project is open.";

    var target = app.project.activeItem;
    if (!aureffxIsComp(target)) return "ERROR|Open the destination composition.";

    var selected = target.selectedLayers;
    if (selected && selected.length > 1) return "ERROR|Select only one layer, or deselect all layers.";
    var referenceLayer = selected && selected.length === 1 ? selected[0] : null;
    var playhead = target.time;
    var perfStart = new Date().getTime(), t0 = perfStart, t1, t2, copyMs = 0, orderMs = 0;

    var templateState = aureffxGetCachedTemplate(extensionPath, effectKey, effectName, templateRelativePath);
    t1 = new Date().getTime();
    if (templateState.error) return "ERROR|" + templateState.error;

    AFXP.beginUndo("Aureffx - " + effectName);
    try {
        var source = aureffxFindComp(templateState.folder, sourceCompName);
        t2 = new Date().getTime();
        if (!source) { AFXP.endUndo(); return "ERROR|Source comp not found: " + sourceCompName; }

        var delta = playhead - Number(anchor);
        var copied = [], i, dstLayer, tc;

        // copyToComp inserts at the top. Copy bottom-to-top so source stacking
        // order is already correct. With no reference layer this also removes
        // the old second pass that moved every layer to the beginning again.
        tc = new Date().getTime();
        for (i = source.numLayers; i >= 1; i--) {
            dstLayer = aureffxCopyLayerAndFind(source.layer(i), target);
            if (!dstLayer) { aureffxRestoreSingleSelection(target, referenceLayer); AFXP.endUndo(); return "ERROR|Could not identify copied layer " + i + "."; }
            aureffxShiftLayer(dstLayer, delta);
            copied.unshift(dstLayer);
        }
        copyMs = new Date().getTime() - tc;

        tc = new Date().getTime();
        if (referenceLayer) aureffxOrderAboveLayer(copied, referenceLayer);
        orderMs = new Date().getTime() - tc;

        aureffxRestoreSingleSelection(target, referenceLayer);
        target.time = playhead;
        AFXP.endUndo();
        return "OK|" + copied.length + "|" + playhead + "|" + delta + "|PERF=cache " + (t1 - t0) + "ms · import " + (templateState.importMs || 0) + "ms · organize " + (templateState.organizeMs || 0) + "ms · import " + (templateState.importMs || 0) + "ms · organize " + (templateState.organizeMs || 0) + "ms · find " + (t2 - t1) + "ms · copy " + copyMs + "ms · order " + orderMs + "ms";
    } catch (err) {
        aureffxRestoreSingleSelection(target, referenceLayer);
        try { AFXP.endUndo(); } catch (undoError) {}
        return "ERROR|" + err.toString();
    }
}

function aureffxApplyDistortion1(extensionPath) {
    return aureffxApplyEffect(
        extensionPath,
        "Distortion 1",
        "effects/distortions/distortion-1/template.aep",
        "Effect 1",
        0.81748415081748
    );
}

function aureffxLastCompMarkerTime(comp) {
    if (!comp) return null;

    var marker, k, t, best = null;

    try {
        marker = comp.markerProperty;
        if (marker && marker.numKeys > 0) {
            for (k = 1; k <= marker.numKeys; k++) {
                t = Number(marker.keyTime(k));
                if (isFinite(t) && (best === null || t > best)) best = t;
            }
        }
    } catch (e) {}

    return best;
}


function aureffxForceDistortionProGlowCompositing(stackComp, copiedBySourceIndex, links, glowComp) {
    var i, j, src, srcRefLayer, dst, meta, ref, prop, glowDst = null, refSource = null;

    // Resolve the copied Skin glow layer first. It must behave as a normal
    // flattened 2D precomp in the destination so Adjustment Layers above it
    // process Skin glow together with the user's clip underneath.
    for (i = 0; i < copiedBySourceIndex.length; i++) {
        dst = copiedBySourceIndex[i];
        if (!dst) continue;
        try {
            src = stackComp.layer(i + 1).source;
            if (src === glowComp) {
                glowDst = dst;
                try { glowDst.guideLayer = false; } catch (g0) {}
                try { glowDst.collapseTransformation = false; } catch (g1) {}
                break;
            }
        } catch (g2) {}
    }

    if (!glowDst) return;

    // copyToComp can leave Layer Control / Set Matte style references using the
    // old numeric layer index. If an Adjustment Layer in the template targets
    // Skin glow (or a legacy direct Skin rotobrush layer), force that reference
    // to the copied Skin glow layer after the final destination ordering.
    for (i = 0; i < copiedBySourceIndex.length; i++) {
        dst = copiedBySourceIndex[i];
        meta = links[i];
        if (!dst || !meta || !meta.layerRefs) continue;

        try {
            if (stackComp.layer(i + 1).adjustmentLayer === true) dst.adjustmentLayer = true;
        } catch (a0) {}

        for (j = 0; j < meta.layerRefs.length; j++) {
            ref = meta.layerRefs[j];
            if (!ref || ref.sourceIndex < 1 || ref.sourceIndex > stackComp.numLayers) continue;

            srcRefLayer = null;
            refSource = null;
            try { srcRefLayer = stackComp.layer(ref.sourceIndex); } catch (a1) { srcRefLayer = null; }
            if (!srcRefLayer) continue;
            try { refSource = srcRefLayer.source; } catch (a2) { refSource = null; }

            var pointsAtGlow = false;
            try { if (refSource === glowComp) pointsAtGlow = true; } catch (a3) {}
            if (!pointsAtGlow && refSource && aureffxIsComp(refSource)) {
                var refKey = aureffxNameKey(refSource.name || "");
                if (refKey === aureffxNameKey("Skin glow") || refKey === aureffxNameKey("Skin rotobrush")) pointsAtGlow = true;
            }
            if (!pointsAtGlow) {
                var layerKey = aureffxNameKey(srcRefLayer.name || "");
                if (layerKey === aureffxNameKey("Skin glow") || layerKey === aureffxNameKey("Skin rotobrush")) pointsAtGlow = true;
            }
            if (!pointsAtGlow) continue;

            prop = aureffxPropertyAtPath(dst, ref.path);
            if (!prop) continue;
            try {
                if (ref.stage !== null && typeof prop.setInputLayerAndStage === "function") {
                    prop.setInputLayerAndStage(glowDst.index, ref.stage);
                } else {
                    prop.setValue(glowDst.index);
                }
            } catch (a4) {}
        }
    }
}


function aureffxRefreshDistortionProUpperAdjustments(targetComp, stackComp, copiedBySourceIndex, glowComp, referenceLayer) {
    var i, src, dst, glowDst = null, records = [], originals = [], refreshed = 0;
    var before = null, fresh = [], oldSelection = [], candidate, viewer = null, commandId = 2080;

    // v1.4.0: reproduce the user's proven manual repair literally:
    // 1) select the whole Adjustment Layer block above Skin glow,
    // 2) run AE's native Duplicate while the destination comp viewer is ACTIVE,
    // 3) move the fresh block to the top while originals still exist,
    // 4) delete the stale originals.
    //
    // The crucial difference from v1.3.9 is Viewer.setActive(). openInViewer()
    // alone does not guarantee that executeCommand() targets the composition;
    // Adobe scripting behavior depends on the active UI context.
    for (i = 0; i < copiedBySourceIndex.length; i++) {
        dst = copiedBySourceIndex[i];
        if (!dst) continue;
        try {
            src = stackComp.layer(i + 1).source;
            if (src === glowComp) {
                glowDst = dst;
                break;
            }
        } catch (findGlowErr) {}
    }

    if (!glowDst) return -1;

    for (i = 0; i < copiedBySourceIndex.length; i++) {
        dst = copiedBySourceIndex[i];
        if (!dst) continue;
        try {
            if (stackComp.layer(i + 1).adjustmentLayer !== true) continue;
            if (dst.index >= glowDst.index) continue;
        } catch (adjErr) {
            continue;
        }
        records.push({ sourceIndex: i, layer: dst, order: dst.index });
    }

    if (!records.length) return 0;
    records.sort(function(a, b) { return a.order - b.order; });

    // Snapshot only the selected layers. Walking every timeline layer just to
    // clear selection becomes expensive in large edits and is unnecessary.
    try {
        var selectedBeforeFocus = targetComp.selectedLayers;
        for (i = 0; i < selectedBeforeFocus.length; i++) {
            candidate = selectedBeforeFocus[i];
            oldSelection.push(candidate);
            try { candidate.selected = false; } catch (deselectSnapshotErr) {}
        }
    } catch (selectionSnapshotErr) {}

    try { viewer = targetComp.openInViewer(); } catch (openViewerErr) { viewer = null; }
    try {
        if (viewer && typeof viewer.setActive === "function") viewer.setActive();
        else if (app.activeViewer && typeof app.activeViewer.setActive === "function") app.activeViewer.setActive();
    } catch (activateViewerErr) {}

    // Focusing a viewer can alter selection state in some AE builds, so select
    // the block only AFTER focus has been established.
    try {
        aureffxDeselectCurrentLayers(targetComp);
        for (i = 0; i < records.length; i++) {
            records[i].layer.locked = false;
            records[i].layer.selected = true;
            originals.push(records[i].layer);
        }
    } catch (selectErr) {}

    before = aureffxSnapshotLayerIdentity(targetComp);

    // Cache the localized Duplicate command lookup for the lifetime of the AE
    // session. Menu discovery is invariant and does not need to run per Apply.
    commandId = aureffxDuplicateCommandId();
    try { app.executeCommand(commandId); } catch (nativeDuplicateErr) {}

    // A successful native Duplicate selects the NEW layers. Use that first,
    // because it mirrors exactly what happens after Ctrl+D in the Timeline.
    try {
        var selectedNow = targetComp.selectedLayers;
        for (i = 0; i < selectedNow.length; i++) {
            candidate = selectedNow[i];
            if (!aureffxLayerExisted(before, candidate)) fresh.push(candidate);
        }
    } catch (selectedNowErr) {}

    // If selection reporting is unavailable, diff the layer objects.
    if (fresh.length !== records.length) {
        fresh = [];
        for (i = 1; i <= targetComp.numLayers; i++) {
            try {
                candidate = targetComp.layer(i);
                if (!aureffxLayerExisted(before, candidate)) fresh.push(candidate);
            } catch (diffErr) {}
        }
    }

    // If executeCommand() could not target the Timeline, remove any partial
    // result and use a same-composition copyToComp pass. copyToComp is documented
    // by Adobe as the scripting equivalent of UI copy/paste and gives AE a fresh
    // destination-layer instance rather than Layer.duplicate()'s stale wrapper.
    if (fresh.length !== records.length) {
        for (i = 0; i < fresh.length; i++) {
            try { fresh[i].remove(); } catch (cleanupPartialErr) {}
        }
        fresh = [];
        try { aureffxDeselectCurrentLayers(targetComp); } catch (clearSelErr) {}

        for (i = 0; i < records.length; i++) {
            candidate = aureffxCopyLayerAndFind(records[i].layer, targetComp);
            if (!candidate) {
                for (var q = 0; q < fresh.length; q++) {
                    try { fresh[q].remove(); } catch (cleanupFallbackErr) {}
                }
                try {
                    aureffxDeselectCurrentLayers(targetComp);
                    if (referenceLayer) referenceLayer.selected = true;
                } catch (restoreOnFailErr) {}
                return -1;
            }
            fresh.push(candidate);
        }
    }

    // Source top-to-bottom order must be preserved. Move the fresh block to the
    // beginning BEFORE removing originals, matching the exact working manual steps.
    fresh.sort(function(a, b) {
        try { return a.index - b.index; } catch (e) { return 0; }
    });
    for (i = fresh.length - 1; i >= 0; i--) {
        try { fresh[i].moveToBeginning(); } catch (moveFreshErr) {}
    }

    // After moving, sort again and map topmost fresh layer to topmost source layer.
    fresh.sort(function(a, b) {
        try { return a.index - b.index; } catch (e) { return 0; }
    });
    if (fresh.length !== records.length) return -1;

    for (i = 0; i < records.length; i++) {
        candidate = fresh[i];
        try { candidate.locked = false; } catch (unlockFreshErr) {}
        try { candidate.adjustmentLayer = true; } catch (forceAdjErr) {}
        aureffxApplyAdjustmentLabel(candidate);
        try { candidate.blendingMode = stackComp.layer(records[i].sourceIndex + 1).blendingMode; } catch (blendFreshErr) {}
        copiedBySourceIndex[records[i].sourceIndex] = candidate;
        refreshed++;
    }

    // Only now remove the stale copyToComp-created originals.
    for (i = 0; i < originals.length; i++) {
        try { originals[i].selected = false; } catch (deselectOriginalErr) {}
    }
    for (i = 0; i < originals.length; i++) {
        try { originals[i].remove(); } catch (removeOriginalErr) {}
    }

    // Put the complete effect block back immediately above the user's clip while
    // preserving the source Effect comp's top-to-bottom order. Do NOT rewrite
    // effect layer-index properties after this native rebuild; the whole point of
    // the refresh is to let AE rebuild that internal state exactly as Ctrl+D does.
    var refreshedBlock = [];
    for (i = 0; i < copiedBySourceIndex.length; i++) {
        if (copiedBySourceIndex[i]) refreshedBlock.push(copiedBySourceIndex[i]);
    }
    if (referenceLayer) aureffxOrderAboveLayer(refreshedBlock, referenceLayer);

    try {
        aureffxDeselectCurrentLayers(targetComp);
        if (referenceLayer) referenceLayer.selected = true;
        else for (i = 0; i < oldSelection.length; i++) oldSelection[i].selected = true;
    } catch (restoreSelectionErr) {}

    return refreshed;
}

function aureffxLastMarkerTimeInComp(comp, adjustmentOnly) {
    if (!comp) return null;

    var best = null, i, k, layer, marker, t;

    for (i = 1; i <= comp.numLayers; i++) {
        try {
            layer = comp.layer(i);

            if (adjustmentOnly === true) {
                try {
                    if (layer.adjustmentLayer !== true) continue;
                } catch (adjustmentErr) {
                    continue;
                }
            }

            marker = layer.property("ADBE Marker") || layer.property("Marker");
            if (!marker || marker.numKeys < 1) continue;

            for (k = 1; k <= marker.numKeys; k++) {
                t = Number(marker.keyTime(k));
                if (isFinite(t) && (best === null || t > best)) best = t;
            }
        } catch (layerMarkerErr) {}
    }

    if (adjustmentOnly !== true) {
        try {
            marker = comp.markerProperty;
            if (marker && marker.numKeys > 0) {
                for (k = 1; k <= marker.numKeys; k++) {
                    t = Number(marker.keyTime(k));
                    if (isFinite(t) && (best === null || t > best)) best = t;
                }
            }
        } catch (compMarkerErr) {}
    }

    return best;
}

function aureffxApplyDistortionProTemplate(extensionPath, effectKey, effectName, templateRelativePath, rotoCompName, finalCompName) {
    if (!app.project) return "ERROR|No project is open.";

    var target = app.project.activeItem;
    if (!aureffxIsComp(target)) return "ERROR|Open the destination composition.";

    var selected = target.selectedLayers;
    if (!selected || selected.length !== 1) {
        return "ERROR|Select exactly one clip before applying Distortion Pro.";
    }

    var sourceClip = selected[0];
    try {
        if (!sourceClip.source) return "ERROR|The selected layer must be a video/precomp layer.";
    } catch (selectionError) {
        return "ERROR|The selected layer must be a video/precomp layer.";
    }

    var playhead = aureffxSnapTimeToFrame(target.time, target.frameDuration);

    // Distortion Pro v1.3.8 uses an explicit three-comp chain:
    //   Skin rotobrush -> Skin glow -> Effect (final stack)
    // This removes all ambiguity from duplicate Skin rotobrush comps and keeps
    // every glow effect inside its own precomp, where AE preserves it natively.
    var templateState = aureffxImportTemplateInstance(extensionPath, effectKey, effectName, templateRelativePath);
    if (templateState.error) return "ERROR|" + templateState.error;

    AFXP.beginUndo("Aureffx - " + effectName);

    try {
        // New Distortion Pro templates can contain only a composition named
        // clip, without Skin rotobrush/Skin glow. Handle that independently;
        // keep the already-approved legacy three-comp path byte-for-byte.
        var legacyRoto = aureffxCollectNamedComps(templateState.folder, "Skin rotobrush", []);
        var configuredRoto = String(rotoCompName || "Skin rotobrush");
        if (aureffxNameKey(configuredRoto) !== "clip" && aureffxNameKey(configuredRoto) !== "skin rotobrush") {
            legacyRoto = legacyRoto.concat(aureffxCollectNamedComps(templateState.folder, configuredRoto, []));
        }
        var legacyGlow = aureffxCollectNamedComps(templateState.folder, "Skin glow", []);
        // Priority 1: find the *direct* Effect > clip reference. Do this even
        // when unrelated Skin rotobrush/Skin glow comps are also present in the
        // imported project: their presence alone must not suppress clip mode.
        var directClip = aureffxFindDirectClipInEffect(templateState.folder, finalCompName || "Effect");
        var mediaTemplate = aureffxFindDirectMediaInEffect(templateState.folder, finalCompName || "Effect");
        if (mediaTemplate && mediaTemplate.error) { AFXP.endUndo(); return "ERROR|" + mediaTemplate.error; }
        // Preload optional Overlay and future AFX Media slots once, preserving
        // the template's original position, trim, animation and masks.
        if (mediaTemplate) {
            var preparedMedia = aureffxPrepareExternalMediaSlots(mediaTemplate.stackComp);
            if (preparedMedia.error) { AFXP.endUndo(); return "ERROR|" + preparedMedia.error; }
        }
        if (directClip && directClip.error) {
            AFXP.endUndo();
            return "ERROR|" + directClip.error;
        }
        var directClipHasLegacyGlow = false, directClipLegacyChain = null;
        if (directClip) {
            // Preserve actual legacy/hybrid templates that directly use Skin
            // glow AND whose Roto comp has a valid timing marker. Such templates
            // still populate *both* Skin rotobrush and the direct clip comp.
            directClipHasLegacyGlow = aureffxCompDirectNamedSourceCount(directClip.stackComp, "Skin glow") > 0;
            if (directClipHasLegacyGlow && legacyRoto.length && legacyGlow.length) {
                directClipLegacyChain = aureffxFindDistortionProChain(
                    templateState.folder, rotoCompName || "Skin rotobrush", finalCompName || "Effect"
                );
                if (directClipLegacyChain.error || directClipLegacyChain.stackComp !== directClip.stackComp ||
                    !directClipLegacyChain.clipComp ||
                    aureffxLastCompMarkerTime(directClipLegacyChain.rotoComp) === null &&
                    aureffxLastMarkerTimeInComp(directClipLegacyChain.rotoComp, false) === null) {
                    directClipLegacyChain = null;
                }
            }
            if (!directClipLegacyChain) {
                var clipDirectSourceTime = 0;
                var clipDirectFrame = Number(target.frameDuration || 1 / 30);
                try {
                    clipDirectSourceTime = typeof sourceClip.sourceTimeAtTime === "function"
                        ? Number(sourceClip.sourceTimeAtTime(playhead, false))
                        : (playhead - sourceClip.startTime) * (100 / sourceClip.stretch);
                } catch (clipDirectTimeErr) {
                    clipDirectSourceTime = (playhead - sourceClip.startTime) * (100 / sourceClip.stretch);
                }
                if (!isFinite(clipDirectSourceTime)) clipDirectSourceTime = 0;
                try {
                    if (Number(sourceClip.source.frameDuration) > 0) clipDirectFrame = Number(sourceClip.source.frameDuration);
                } catch (clipDirectFrameErr) {}
                var directResult = aureffxApplyClipOnlyDistortionPro(
                    target, sourceClip, directClip, playhead, clipDirectSourceTime, clipDirectFrame
                );
                aureffxRestoreSingleSelection(target, sourceClip);
                AFXP.endUndo();
                return directResult;
            }
        }
        // An Overlay-only future template can be used without Clip. It still
        // copies the authored Overlay precomp + adjustment stack to the target.
        var mediaOnlyLegacyChain = null;
        if (!directClip && mediaTemplate && !mediaTemplate.clipComp && legacyRoto.length && legacyGlow.length) {
            mediaOnlyLegacyChain = aureffxFindDistortionProChain(
                templateState.folder, rotoCompName || "Skin rotobrush", finalCompName || "Effect"
            );
        }
        if (!directClip && mediaTemplate && !mediaTemplate.clipComp &&
            (!mediaOnlyLegacyChain || mediaOnlyLegacyChain.error ||
             mediaOnlyLegacyChain.stackComp !== mediaTemplate.stackComp)) {
            var onlyMediaResult = aureffxApplyClipOnlyDistortionPro(
                target, sourceClip, mediaTemplate, playhead, 0, Number(target.frameDuration || 1 / 30)
            );
            aureffxRestoreSingleSelection(target, sourceClip);
            AFXP.endUndo();
            return onlyMediaResult;
        }
        if (!directClip && (!legacyRoto.length || !legacyGlow.length)) {
            var clipOnly = aureffxFindClipOnlyDistortionProTemplate(templateState.folder, finalCompName || "Effect");
            if (clipOnly) {
                var clipResult;
                if (clipOnly.error) clipResult = "ERROR|" + clipOnly.error;
                else {
                    var clipSourceTime = 0, clipSourceFrame = Number(target.frameDuration || 1 / 30);
                    try {
                        clipSourceTime = typeof sourceClip.sourceTimeAtTime === "function"
                            ? Number(sourceClip.sourceTimeAtTime(playhead, false))
                            : (playhead - sourceClip.startTime) * (100 / sourceClip.stretch);
                    } catch (clipTimeErr) { clipSourceTime = (playhead - sourceClip.startTime) * (100 / sourceClip.stretch); }
                    if (!isFinite(clipSourceTime)) clipSourceTime = 0;
                    try {
                        if (Number(sourceClip.source.frameDuration) > 0) clipSourceFrame = Number(sourceClip.source.frameDuration);
                    } catch (clipFrameErr) {}
                    clipResult = aureffxApplyClipOnlyDistortionPro(target, sourceClip, clipOnly, playhead, clipSourceTime, clipSourceFrame);
                }
                aureffxRestoreSingleSelection(target, sourceClip);
                AFXP.endUndo();
                return clipResult;
            }
        }
        var chain = directClipLegacyChain || aureffxFindDistortionProChain(templateState.folder, rotoCompName || "Skin rotobrush", finalCompName || "Effect");
        if (chain.error) {
            AFXP.endUndo();
            return "ERROR|" + chain.error;
        }

        var rotoComp = chain.rotoComp;
        var glowComp = chain.glowComp;
        var clipComp = chain.clipComp; // Optional direct precomp; old effects omit it.
        var stackComp = chain.stackComp;
        var i, copiedRoto, stretchScale, rotoFrame, newStart;
        var actualSourceTime, sourceError, verifyPass;

        var targetFrame = Number(target.frameDuration || 0);
        if (!isFinite(targetFrame) || targetFrame <= 0) targetFrame = 1 / 30;

        var sourceFrame = targetFrame;
        try {
            if (sourceClip.source && isFinite(Number(sourceClip.source.frameDuration)) && Number(sourceClip.source.frameDuration) > 0) {
                sourceFrame = Number(sourceClip.source.frameDuration);
            }
        } catch (sourceFrameErr) {}

        var selectedSourceTime = 0;
        try {
            if (typeof sourceClip.sourceTimeAtTime === "function") {
                selectedSourceTime = Number(sourceClip.sourceTimeAtTime(playhead, false));
            } else {
                selectedSourceTime = (playhead - sourceClip.startTime) * (100 / sourceClip.stretch);
            }
        } catch (sourceTimeErr) {
            selectedSourceTime = (playhead - sourceClip.startTime) * (100 / sourceClip.stretch);
        }
        if (!isFinite(selectedSourceTime)) selectedSourceTime = 0;

        // Skin rotobrush is now intentionally unique. Its marker defines the
        // exact last source frame used by the effect. Skin glow references this
        // comp, so every glow pass sees the very same roto result.
        var rotoMarkerTime = aureffxLastCompMarkerTime(rotoComp);
        if (rotoMarkerTime === null || !isFinite(rotoMarkerTime)) {
            rotoMarkerTime = aureffxLastMarkerTimeInComp(rotoComp, false);
        }
        if (rotoMarkerTime === null || !isFinite(rotoMarkerTime)) {
            AFXP.endUndo();
            return "ERROR|Add a marker on the last intended frame inside " + rotoComp.name + ".";
        }

        for (i = rotoComp.numLayers; i >= 1; i--) {
            try { rotoComp.layer(i).remove(); } catch (removeErr) {}
        }

        copiedRoto = aureffxCopyLayerAndFind(sourceClip, rotoComp);
        if (!copiedRoto) {
            AFXP.endUndo();
            return "ERROR|Could not copy the selected clip into " + rotoComp.name + ".";
        }

        stretchScale = 1;
        try { stretchScale = Number(copiedRoto.stretch || 100) / 100; } catch (stretchErr) { stretchScale = 1; }
        if (!isFinite(stretchScale) || Math.abs(stretchScale) < 0.000001) stretchScale = 1;

        rotoFrame = Number(rotoComp.frameDuration || 0);
        if (!isFinite(rotoFrame) || rotoFrame <= 0) rotoFrame = targetFrame;
        rotoMarkerTime = aureffxSnapTimeToFrame(rotoMarkerTime, rotoFrame);

        newStart = rotoMarkerTime - (selectedSourceTime * stretchScale);
        try { copiedRoto.locked = false; } catch (unlockRotoErr) {}
        try { copiedRoto.startTime = newStart; } catch (r0) {}

        for (verifyPass = 0; verifyPass < 4; verifyPass++) {
            try {
                if (typeof copiedRoto.sourceTimeAtTime !== "function") break;
                actualSourceTime = Number(copiedRoto.sourceTimeAtTime(rotoMarkerTime, false));
                if (!isFinite(actualSourceTime)) break;
                sourceError = actualSourceTime - selectedSourceTime;
                if (Math.abs(sourceError) < sourceFrame * 0.01) break;
                newStart = newStart + (sourceError * stretchScale);
                copiedRoto.startTime = newStart;
            } catch (verifySourceErr) { break; }
        }

        try { copiedRoto.inPoint = Math.max(0, newStart); } catch (r1) {}
        try { copiedRoto.outPoint = Math.min(rotoComp.duration, rotoMarkerTime + rotoFrame); } catch (r2) {}

        // Optional template composition named "clip", directly inside Effect:
        // replace its placeholder with the selected footage, WITHOUT Roto Brush.
        // Use its own last marker if provided; otherwise share the Skin rotobrush
        // source-time anchor so both references show the same frame.
        if (clipComp) {
            var syncedClip = aureffxCopySelectedToClipEnd(sourceClip, clipComp, selectedSourceTime, sourceFrame);
            if (syncedClip.error) {
                AFXP.endUndo();
                return "ERROR|" + syncedClip.error;
            }
        }

        // Validate the architecture before touching the user's timeline. This is
        // also the hard category boundary: the final Distortion Pro stack must
        // use Skin glow as its composition layer, never a CC/CRT/other catalog comp.
        var glowLayerCount = 0;
        var sourcePrecompCount = 0;
        var sourceAdjustmentCount = 0;
        var sourceItem = null;
        for (i = 1; i <= stackComp.numLayers; i++) {
            try {
                sourceItem = stackComp.layer(i).source;
                if (sourceItem && aureffxIsComp(sourceItem)) {
                    sourcePrecompCount++;
                    if (sourceItem === glowComp) glowLayerCount++;
                }
            } catch (srcCountErr) {}
            try {
                if (stackComp.layer(i).adjustmentLayer === true) sourceAdjustmentCount++;
            } catch (adjCountErr) {}
        }
        if (glowLayerCount < 1) {
            AFXP.endUndo();
            return "ERROR|The Distortion Pro final composition must contain at least one Skin glow layer.";
        }

        // Keep the already-approved timing behavior, but anchor it to Skin glow
        // instead of Skin rotobrush because Skin glow is now the direct precomp in
        // the final stack. Shake markers remain internal cues and are ignored.
        var sourceAnchor = aureffxLastMarkerOnSpecificSourceLayers(stackComp, glowComp);
        if (sourceAnchor === null || !isFinite(sourceAnchor)) {
            sourceAnchor = aureffxLastCompMarkerTime(stackComp);
        }
        if (sourceAnchor === null || !isFinite(sourceAnchor)) {
            sourceAnchor = aureffxLastVisibleFrameOnSpecificSourceLayers(stackComp, glowComp);
        }
        if (sourceAnchor === null || !isFinite(sourceAnchor)) {
            AFXP.endUndo();
            return "ERROR|Add a marker on the last intended frame of the Skin glow layer or the Distortion Pro final comp.";
        }
        sourceAnchor = aureffxSnapTimeToFrame(sourceAnchor, stackComp.frameDuration);

        // v1.3.8: keep every Adjustment Layer OUTSIDE Skin glow. This is
        // intentional: in the destination comp they must process the merged result
        // of Skin glow + the user clip underneath, exactly like the source template.
        // Do not precompose or isolate these adjustment layers.
        var delta = playhead - sourceAnchor;
        var copied = [], copiedBySourceIndex = [], dstLayer, sourceLayerForCopy, layerSource;
        var stackLinks = aureffxCaptureStackLinks(stackComp);

        for (i = 1; i <= stackComp.numLayers; i++) {
            sourceLayerForCopy = stackComp.layer(i);
            copiedBySourceIndex[i - 1] = null;

            if (aureffxLooksLikeForeignCatalogLayer(sourceLayerForCopy)) continue;

            // Allow only the template's own Skin glow and optional clip comp.
            // Unrelated CC / CRT / Transition precomps remain excluded.
            layerSource = null;
            try { layerSource = sourceLayerForCopy.source; } catch (layerSourceErr) { layerSource = null; }
            if (layerSource && aureffxIsComp(layerSource) && layerSource !== glowComp &&
                layerSource !== clipComp && !aureffxMediaSlotType(layerSource)) continue;

            dstLayer = aureffxCopyLayerAndFind(sourceLayerForCopy, target);
            if (!dstLayer) {
                aureffxRestoreSingleSelection(target, sourceClip);
                AFXP.endUndo();
                return "ERROR|Could not identify copied Distortion Pro layer " + i + ".";
            }

            try { dstLayer.locked = false; } catch (unlockErr) {}
            aureffxRestoreLayerVisualState(sourceLayerForCopy, dstLayer);
            // Preserve the template's actual blending mode (Add/Screen/Multiply/etc).
            // copyToComp already transfers it; aureffxRestoreLayerVisualState verifies it.
            aureffxShiftLayer(dstLayer, delta);
            copied.push(dstLayer);
            copiedBySourceIndex[i - 1] = dstLayer;
        }

        if (!copied.length) {
            AFXP.endUndo();
            return "ERROR|No valid Distortion Pro layers were found after category isolation.";
        }

        aureffxOrderAboveLayer(copied, sourceClip);
        aureffxRestoreStackLinksMapped(copiedBySourceIndex, stackLinks);
        aureffxForceDistortionProGlowCompositing(stackComp, copiedBySourceIndex, stackLinks, glowComp);

        // v1.3.8: AE can keep a stale render/effect context on Adjustment Layers
        // brought over by copyToComp(). The user's proven manual fix is to duplicate
        // those upper Adjustment Layers in the destination and delete the originals.
        // Automate that exact refresh here, without moving them into Skin glow.
        var refreshedAdjustmentCount = aureffxRefreshDistortionProUpperAdjustments(
            target, stackComp, copiedBySourceIndex, glowComp, sourceClip
        );

        // A negative result means AE did not create a fresh destination block.
        // Fail visibly instead of silently returning a broken Distortion Pro.
        if (refreshedAdjustmentCount < 0) {
            AFXP.endUndo();
            return "ERROR|After Effects could not rebuild the Distortion Pro Adjustment Layers in the destination composition.";
        }

        copied = [];
        for (i = 0; i < copiedBySourceIndex.length; i++) {
            if (copiedBySourceIndex[i]) copied.push(copiedBySourceIndex[i]);
        }

        // The refresh path can rebuild upper adjustments. Preserve each layer's
        // source Blend Mode instead of flattening every layer to Normal.
        for (i = 0; i < copiedBySourceIndex.length; i++) {
            if (!copiedBySourceIndex[i]) continue;
            try { copiedBySourceIndex[i].blendingMode = stackComp.layer(i + 1).blendingMode; } catch (finalBlendErr) {}
        }
        aureffxRestoreSingleSelection(target, sourceClip);
        target.time = playhead;
        AFXP.endUndo();
        return "OK|" + copied.length + "|" + playhead + "|" + sourceAnchor + "|" + rotoMarkerTime + "|" + delta + "|1|" + sourcePrecompCount + "|" + sourceAdjustmentCount + "|" + glowLayerCount + "|" + refreshedAdjustmentCount;
    } catch (err) {
        aureffxRestoreSingleSelection(target, sourceClip);
        try { AFXP.endUndo(); } catch (undoErr) {}
        return "ERROR|" + err.toString();
    }
}


// Backward-compatible host entry point for older panel JS during hot reloads.

function aureffxApplySkinTemplate(extensionPath, effectKey, effectName, templateRelativePath, rotoCompName, finalCompName) {
    return aureffxApplyDistortionProTemplate(extensionPath, effectKey, effectName, templateRelativePath, rotoCompName, finalCompName);
}

function aureffxFindAdjustmentSource(folder) {
    var preferred = aureffxFindComp(folder, "Effect");
    var i, j, it, hit;

    if (preferred) {
        for (j = 1; j <= preferred.numLayers; j++) {
            try {
                if (preferred.layer(j).adjustmentLayer === true) {
                    return preferred.layer(j);
                }
            } catch (e0) {}
        }
    }

    if (!folder || folder.numItems === undefined) return null;

    for (i = 1; i <= folder.numItems; i++) {
        it = folder.item(i);

        if (aureffxIsComp(it)) {
            for (j = 1; j <= it.numLayers; j++) {
                try {
                    if (it.layer(j).adjustmentLayer === true) {
                        return it.layer(j);
                    }
                } catch (e1) {}
            }
        }

        try {
            if (it.numItems !== undefined) {
                hit = aureffxFindAdjustmentSource(it);
                if (hit) return hit;
            }
        } catch (e2) {}
    }

    return null;
}

function aureffxApplyAdjustmentEffect(extensionPath, effectKey, effectName, templateRelativePath) {
    var perfT0 = new Date().getTime(), perfT1 = perfT0, perfCopy = 0;
    if (!app.project) return "ERROR|No project is open.";

    var target = app.project.activeItem;
    if (!aureffxIsComp(target)) return "ERROR|Open the destination composition.";

    var selected = target.selectedLayers;

    if (selected && selected.length > 1) {
        return "ERROR|Select only one layer, or deselect all layers.";
    }

    var referenceLayer = null;
    var desiredIn = 0;
    var desiredOut = target.duration;

    if (selected && selected.length === 1) {
        referenceLayer = selected[0];

        try { desiredIn = referenceLayer.inPoint; } catch (e0) { desiredIn = 0; }
        try { desiredOut = referenceLayer.outPoint; } catch (e1) { desiredOut = target.duration; }
    }

    // Keep template import/cache outside the timeline undo transaction.
    var templateState = aureffxGetCachedTemplate(extensionPath, effectKey, effectName, templateRelativePath);
    perfT1 = new Date().getTime();
    if (templateState.error) return "ERROR|" + templateState.error;

    AFXP.beginUndo("Aureffx - " + effectName);

    try {
        var sourceLayer = aureffxFindAdjustmentSource(templateState.folder);

        if (!sourceLayer) {
            AFXP.endUndo();
            return "ERROR|No Adjustment Layer was found in the effect template.";
        }

        var perfCopyStart = new Date().getTime();
        var dstLayer = aureffxCopyLayerAndFind(sourceLayer, target);
        perfCopy = new Date().getTime() - perfCopyStart;

        if (!dstLayer) {
            AFXP.endUndo();
            return "ERROR|Could not identify the copied Adjustment Layer.";
        }

        // CC / CRT rule: when a layer is selected, the new Adjustment Layer
        // must match that layer's exact visible range. A marker inside the template
        // must never override the selected layer duration or shift existing effects.
        // With no layer selected, marker-based templates still align to the playhead.
        var sourceIn = 0, sourceMarkerTime = null, markerProp = null;
        try { sourceIn = dstLayer.inPoint; } catch (e2) {}
        try {
            markerProp = sourceLayer.property("ADBE Marker") || sourceLayer.property("Marker");
            if (markerProp && markerProp.numKeys > 0) sourceMarkerTime = Number(markerProp.keyTime(1));
        } catch (markerErr) { sourceMarkerTime = null; }

        if (referenceLayer) {
            // Exact CC/CRT rule: same timeline position and visible duration as
            // the selected clip. Selection controls placement only; no existing
            // layer is shifted, trimmed, reordered or otherwise modified.
            aureffxShiftLayer(dstLayer, desiredIn - sourceIn);
            try { dstLayer.inPoint = desiredIn; } catch (e3) {}
            try { dstLayer.outPoint = desiredOut; } catch (e4) {}
        } else if (sourceMarkerTime !== null && isFinite(sourceMarkerTime)) {
            aureffxShiftLayer(dstLayer, target.time - sourceMarkerTime);
        } else {
            aureffxShiftLayer(dstLayer, desiredIn - sourceIn);
            try { dstLayer.inPoint = desiredIn; } catch (e5) {}
            try { dstLayer.outPoint = desiredOut; } catch (e6) {}
        }
        try { dstLayer.adjustmentLayer = true; } catch (e5) {}
        aureffxApplyAdjustmentLabel(dstLayer);
        try { dstLayer.name = effectName; } catch (e6) {}

        if (referenceLayer) {
            try { dstLayer.moveBefore(referenceLayer); } catch (e7) {}
        } else {
            try { dstLayer.moveToBeginning(); } catch (e8) {}
        }


        aureffxRestoreSingleSelection(target, referenceLayer);
        AFXP.endUndo();
        return "OK|1|" + desiredIn + "|" + desiredOut + "|PERF=cache " + (perfT1 - perfT0) + "ms · import " + (templateState.importMs || 0) + "ms · organize " + (templateState.organizeMs || 0) + "ms · copy " + perfCopy + "ms";
    } catch (err) {
        aureffxRestoreSingleSelection(target, referenceLayer);
        try { AFXP.endUndo(); } catch (undoErr) {}
        return "ERROR|" + err.toString();
    }
}


function aureffxFindMarkedSource(folder) {
    var preferredNames = ["Effect", "Effect 1"];
    var p, i, j, k, comp, t, found;

    function markerInComp(c) {
        var li, mk, ki;

        // Prefer a marker placed on a layer, which is how Aureffx transition
        // templates define the exact alignment frame.
        for (li = 1; li <= c.numLayers; li++) {
            try {
                mk = c.layer(li).property("ADBE Marker") || c.layer(li).property("Marker");
                if (mk && mk.numKeys > 0) {
                    return { comp: c, time: mk.keyTime(1) };
                }
            } catch (e0) {}
        }

        // Also accept a composition marker if one is used.
        try {
            mk = c.markerProperty;
            if (mk && mk.numKeys > 0) {
                return { comp: c, time: mk.keyTime(1) };
            }
        } catch (e1) {}

        return null;
    }

    // First try conventional source comp names.
    for (p = 0; p < preferredNames.length; p++) {
        comp = aureffxFindComp(folder, preferredNames[p]);
        if (comp) {
            found = markerInComp(comp);
            if (found) return found;
        }
    }

    // Otherwise recursively find the first composition that contains a marker.
    function walk(f) {
        var x, item, hit;

        if (!f || f.numItems === undefined) return null;

        for (x = 1; x <= f.numItems; x++) {
            item = f.item(x);

            if (aureffxIsComp(item)) {
                hit = markerInComp(item);
                if (hit) return hit;
            }

            try {
                if (item.numItems !== undefined) {
                    hit = walk(item);
                    if (hit) return hit;
                }
            } catch (e2) {}
        }

        return null;
    }

    return walk(folder);
}

function aureffxApplyMarkedEffect(extensionPath, effectKey, effectName, templateRelativePath) {
    if (!app.project) return "ERROR|No project is open.";
    var target = app.project.activeItem;
    if (!aureffxIsComp(target)) return "ERROR|Open the destination composition.";

    var selected = target.selectedLayers;
    if (selected && selected.length > 1) return "ERROR|Select only one layer, or deselect all layers.";
    var referenceLayer = selected && selected.length === 1 ? selected[0] : null;
    var playhead = target.time;
    var t0 = new Date().getTime(), t1, t2, copyMs = 0, orderMs = 0;

    // Import/cache remains outside AE's native Undo group. Importing PROJECT
    // inside beginUndoGroup can produce "Undo group mismatch" in AE 26. The
    // Aureffx transaction journal handles imported project items independently.
    var templateState = aureffxGetCachedTemplate(extensionPath, effectKey, effectName, templateRelativePath);
    t1 = new Date().getTime();
    if (templateState.error) return "ERROR|" + templateState.error;

    AFXP.beginUndo("Aureffx - " + effectName);
    try {
        var marked = aureffxFindMarkedSource(templateState.folder);
        t2 = new Date().getTime();
        if (!marked || !marked.comp) { AFXP.endUndo(); return "ERROR|No marker was found in the transition template."; }

        var source = marked.comp, markerTime = Number(marked.time), delta = playhead - markerTime;
        var copied = [], i, dstLayer, tc = new Date().getTime();

        // v2 fast path A/B: restore the v1.2.5 copy direction. That build copied
        // source layers top-to-bottom and repaired stacking once at the end.
        // Current builds copy bottom-to-top; on a comp that already contains one
        // Distortion stack, the first native copyToComp() took ~5 seconds by itself.
        // This isolates whether that direction change caused the regression.
        for (i = 1; i <= source.numLayers; i++) {
            dstLayer = aureffxCopyLayerAndFind(source.layer(i), target);
            if (!dstLayer) { aureffxRestoreSingleSelection(target, referenceLayer); AFXP.endUndo(); return "ERROR|Could not identify copied layer " + i + "."; }
            aureffxShiftLayer(dstLayer, delta);
            copied.push(dstLayer);
        }
        copyMs = new Date().getTime() - tc;

        tc = new Date().getTime();
        if (referenceLayer) aureffxOrderAboveLayer(copied, referenceLayer);
        else aureffxOrderAtTop(copied);
        orderMs = new Date().getTime() - tc;
        aureffxRestoreSingleSelection(target, referenceLayer);
        target.time = playhead;

        AFXP.endUndo();
        return "OK|" + copied.length + "|" + playhead + "|" + markerTime + "|PERF=cache " + (t1 - t0) + "ms · import " + (templateState.importMs || 0) + "ms · organize " + (templateState.organizeMs || 0) + "ms · find " + (t2 - t1) + "ms · copy " + copyMs + "ms · order " + orderMs + "ms · mode legacy-order";
    } catch (err) {
        aureffxRestoreSingleSelection(target, referenceLayer);
        try { AFXP.endUndo(); } catch (undoErr) {}
        return "ERROR|" + err.toString();
    }
}

function aureffxHasCachedEffect(effectKey, effectName) {
    if (!app.project) return "ERROR|No project is open.";
    try {
        var root = aureffxFindDirectFolder(app.project.rootFolder, "Aureffx");
        if (!root) return "OK|0";

        // Since v1.4.4 the visible AE Project folder uses the catalog name, not
        // the internal UUID. Check the display name first so a cached Transition,
        // CC, CRT, Shake or standard Distortion is actually reused. Keep the UUID
        // fallback for projects created by older Aureffx builds.
        var folder = null;
        var displayName = String(effectName || "");
        var internalKey = String(effectKey || "");
        if (displayName) folder = aureffxFindDirectFolder(root, displayName);
        if ((!folder || folder.numItems < 1) && internalKey) folder = aureffxFindDirectFolder(root, internalKey);
        if (!folder || folder.numItems < 1) return "OK|0";
        return "OK|1";
    } catch (err) {
        return "OK|0";
    }
}

function aureffxChooseFfxFile() {
    try {
        // Older CEP hosts: native After Effects picker also supports multiple files.
        var files = File.openDialog(aureffxMediaPrompt("Selecione presets .ffx", "Select .ffx presets"), "Adobe After Effects Preset:*.ffx", true);
        if (!files) return "CANCEL";
        if (!(files instanceof Array)) files = [files];
        var paths = [];
        for (var i = 0; i < files.length; i++) {
            if (String(files[i].name || "").toLowerCase().slice(-4) === ".ffx") paths.push(files[i].fsName);
        }
        if (!paths.length) return "ERROR|Choose one or more After Effects .ffx presets.";
        // Windows paths cannot contain a newline, so each entry is unambiguous.
        return "OK|" + paths.join("\n");
    } catch (err) {
        return "ERROR|" + err.toString();
    }
}

function aureffxInspectCustomSelection() {
    try {
        if (!app.project || !(app.project.activeItem instanceof CompItem))
            return "ERROR|Open the composition containing the layers to save.";
        var layers = app.project.activeItem.selectedLayers;
        if (!layers || !layers.length) return "ERROR|Select the layers to save.";
        var needsName = false;
        for (var i = 0; i < layers.length; i++) {
            try { if (layers[i].adjustmentLayer === true) needsName = true; } catch (e) {}
        }
        var suggested = String(layers[0].name || "Selected layers").replace(/[\r\n]/g, " ");
        // The panel uses the complete remainder as the layer name (pipes allowed).
        return "OK|" + (needsName ? "1" : "0") + "|" + layers.length + "|" + suggested;
    } catch (err) {
        return "ERROR|" + err.toString();
    }
}

function aureffxSafePropValue(value) {
    if (value === null || value === undefined) return null;
    if (typeof value === "number" || typeof value === "string" || typeof value === "boolean") return value;
    try {
        if (value.length !== undefined) {
            var out = [], i;
            for (i = 0; i < value.length; i++) {
                if (typeof value[i] !== "number" && typeof value[i] !== "string" && typeof value[i] !== "boolean") return null;
                out.push(value[i]);
            }
            return out;
        }
    } catch (e) {}
    return null;
}

// Commercial Customer My Effects (.aurefx schema 1): preserve AE keyframe interpolation,
// speed/influence handles and spatial tangents. Optional metadata keeps older
// .aurefx files readable without migration.
function aureffxInterpolationName(value) {
    try {
        if (value === KeyframeInterpolationType.LINEAR) return "LINEAR";
        if (value === KeyframeInterpolationType.BEZIER) return "BEZIER";
        if (value === KeyframeInterpolationType.HOLD) return "HOLD";
    } catch (err) {}
    return null;
}

function aureffxInterpolationValue(name) {
    if (name === "LINEAR") return KeyframeInterpolationType.LINEAR;
    if (name === "BEZIER") return KeyframeInterpolationType.BEZIER;
    if (name === "HOLD") return KeyframeInterpolationType.HOLD;
    return null;
}

function aureffxCaptureTemporalEase(values) {
    var out = [], i, speed, influence;
    if (!values || !values.length) return null;
    for (i = 0; i < values.length; i++) {
        speed = Number(values[i].speed);
        influence = Number(values[i].influence);
        if (!isFinite(speed) || !isFinite(influence)) return null;
        out.push({ speed: speed, influence: influence });
    }
    return out.length ? out : null;
}

function aureffxCaptureKeyframeStyle(prop, keyIndex) {
    var style = {}, value, kind = null;
    try { style.inType = aureffxInterpolationName(prop.keyInInterpolationType(keyIndex)); } catch (e0) {}
    try { style.outType = aureffxInterpolationName(prop.keyOutInterpolationType(keyIndex)); } catch (e1) {}
    try { value = aureffxCaptureTemporalEase(prop.keyInTemporalEase(keyIndex)); if (value) style.inEase = value; } catch (e2) {}
    try { value = aureffxCaptureTemporalEase(prop.keyOutTemporalEase(keyIndex)); if (value) style.outEase = value; } catch (e3) {}
    try { style.temporalContinuous = prop.keyTemporalContinuous(keyIndex) === true; } catch (e4) {}
    try { style.temporalAutoBezier = prop.keyTemporalAutoBezier(keyIndex) === true; } catch (e5) {}
    try { kind = prop.propertyValueType; } catch (e6) {}
    try {
        if (kind === PropertyValueType.TwoD_SPATIAL || kind === PropertyValueType.ThreeD_SPATIAL) {
            style.inSpatialTangent = aureffxSafePropValue(prop.keyInSpatialTangent(keyIndex));
            style.outSpatialTangent = aureffxSafePropValue(prop.keyOutSpatialTangent(keyIndex));
            style.spatialContinuous = prop.keySpatialContinuous(keyIndex) === true;
            style.spatialAutoBezier = prop.keySpatialAutoBezier(keyIndex) === true;
            style.roving = prop.keyRoving(keyIndex) === true;
        }
    } catch (e7) {}
    return style;
}

function aureffxCaptureKeyframe(prop, keyIndex, anchorTime) {
    var value = aureffxSafePropValue(prop.keyValue(keyIndex));
    if (value === null) return null;
    var key = { t: prop.keyTime(keyIndex) - anchorTime, v: value };
    key.interpolation = aureffxCaptureKeyframeStyle(prop, keyIndex);
    return key;
}

function aureffxRestoreTemporalEase(values) {
    if (!values || !values.length) return null;
    var out = [], i, speed, influence;
    for (i = 0; i < values.length; i++) {
        if (!values[i]) return null;
        speed = Number(values[i].speed);
        influence = Number(values[i].influence);
        if (!isFinite(speed) || !isFinite(influence) || influence < 0.1 || influence > 100) return null;
        out.push(new KeyframeEase(speed, influence));
    }
    return out.length ? out : null;
}

function aureffxRestoreKeyframeInterpolation(prop, keyIndex, style) {
    if (!style) return;
    var inType = aureffxInterpolationValue(style.inType);
    var outType = aureffxInterpolationValue(style.outType);
    if (inType === null || outType === null) return;
    try { prop.setInterpolationTypeAtKey(keyIndex, inType, outType); } catch (e0) {}
}

function aureffxRestoreKeyframeStyle(prop, keyIndex, style) {
    if (!style) return;
    var inEase, outEase;
    // Disable automatic shaping before restoring separately edited speed handles.
    // Auto-Bezier keyframes are restored as auto; manual handles as exact values.
    if (style.temporalAutoBezier === false) {
        try { prop.setTemporalAutoBezierAtKey(keyIndex, false); } catch (e0) {}
    }
    if (typeof style.temporalContinuous === "boolean") {
        try { prop.setTemporalContinuousAtKey(keyIndex, style.temporalContinuous); } catch (e1) {}
    }
    if (style.temporalAutoBezier === true) {
        try { prop.setTemporalAutoBezierAtKey(keyIndex, true); } catch (e2) {}
    } else {
        inEase = aureffxRestoreTemporalEase(style.inEase);
        outEase = aureffxRestoreTemporalEase(style.outEase);
        if (inEase && outEase) {
            try { prop.setTemporalEaseAtKey(keyIndex, inEase, outEase); } catch (e3) {}
        }
    }
    if (style.spatialAutoBezier === false) {
        try { prop.setSpatialAutoBezierAtKey(keyIndex, false); } catch (e4) {}
    }
    if (typeof style.spatialContinuous === "boolean") {
        try { prop.setSpatialContinuousAtKey(keyIndex, style.spatialContinuous); } catch (e5) {}
    }
    if (style.spatialAutoBezier === true) {
        try { prop.setSpatialAutoBezierAtKey(keyIndex, true); } catch (e6) {}
    } else if (style.inSpatialTangent && style.outSpatialTangent) {
        try { prop.setSpatialTangentsAtKey(keyIndex, style.inSpatialTangent, style.outSpatialTangent); } catch (e7) {}
    }
    // Roving may recalculate timing; apply it after the other keyframe flags.
    if (typeof style.roving === "boolean") {
        try { prop.setRovingAtKey(keyIndex, style.roving); } catch (e8) {}
    }
}

function aureffxSerializeProperty(prop, anchorTime) {
    var out = { matchName: prop.matchName, name: prop.name, propertyType: prop.propertyType };
    var i, val;

    if (prop.propertyType === PropertyType.PROPERTY) {
        try {
            if (prop.matchName === "ADBE Marker") return null;
        } catch (e0) {}

        try { out.expression = prop.canSetExpression ? prop.expression : ""; } catch (e1) { out.expression = ""; }
        try { out.enabled = prop.enabled; } catch (e2) {}

        try {
            if (prop.numKeys && prop.numKeys > 0) {
                out.keys = [];
                for (i = 1; i <= prop.numKeys; i++) {
                    val = aureffxCaptureKeyframe(prop, i, anchorTime);
                    if (val !== null) out.keys.push(val);
                }
            } else {
                val = aureffxSafePropValue(prop.value);
                if (val !== null) out.value = val;
            }
        } catch (e3) {}
        return out;
    }

    out.children = [];
    try {
        for (i = 1; i <= prop.numProperties; i++) {
            var child = aureffxSerializeProperty(prop.property(i), anchorTime);
            if (child) out.children.push(child);
        }
    } catch (e4) {}
    return out;
}

function aureffxSerializeEffectProperty(prop, anchorTime) {
    if (!prop) return null;
    var out = { matchName: prop.matchName, name: prop.name, propertyType: prop.propertyType };
    var i, val, modified = false, expression = "", child;

    if (prop.propertyType === PropertyType.PROPERTY) {
        try { if (prop.matchName === "ADBE Marker") return null; } catch (e0) {}
        try { if (prop.numKeys && prop.numKeys > 0) modified = true; } catch (e1) {}
        try { expression = prop.canSetExpression ? String(prop.expression || "") : ""; if (expression) modified = true; } catch (e2) { expression = ""; }
        try { if (prop.isModified === true) modified = true; } catch (e3) {}
        if (!modified) return null;

        if (expression) out.expression = expression;
        try {
            if (prop.numKeys && prop.numKeys > 0) {
                out.keys = [];
                for (i = 1; i <= prop.numKeys; i++) {
                    val = aureffxCaptureKeyframe(prop, i, anchorTime);
                    if (val !== null) out.keys.push(val);
                }
            } else {
                val = aureffxSafePropValue(prop.value);
                if (val !== null) out.value = val;
            }
        } catch (e4) {}
        return out;
    }

    out.children = [];
    try {
        for (i = 1; i <= prop.numProperties; i++) {
            child = aureffxSerializeEffectProperty(prop.property(i), anchorTime);
            if (child) out.children.push(child);
        }
    } catch (e5) {}
    return out.children.length ? out : null;
}

function aureffxSerializeMarkers(layer, anchorTime) {
    var out = [], marker, i, mv;
    try {
        marker = layer.property("ADBE Marker");
        if (!marker) marker = layer.property("Marker");
        if (!marker) return out;
        for (i = 1; i <= marker.numKeys; i++) {
            mv = marker.keyValue(i);
            out.push({
                t: marker.keyTime(i) - anchorTime,
                comment: String(mv.comment || ""),
                duration: Number(mv.duration || 0)
            });
        }
    } catch (e) {}
    return out;
}

// BlendingMode enum values are not guaranteed to survive ExtendScript JSON
// serialization as primitives. Keep symbolic enum names for new .aurefx files,
// while retaining the legacy numeric/string `blend` for old captures.
function aureffxBlendModeName(value) {
    var key, i;
    // Do not rely on enum-property enumeration in ExtendScript: supported AE
    // versions differ in how host-enumeration objects expose their keys.
    var known = ["NORMAL","DISSOLVE","DANCING_DISSOLVE","DARKEN","MULTIPLY",
        "COLOR_BURN","CLASSIC_COLOR_BURN","LINEAR_BURN","DARKER_COLOR",
        "ADD","LIGHTEN","SCREEN","COLOR_DODGE","CLASSIC_COLOR_DODGE",
        "LINEAR_DODGE","LIGHTER_COLOR","OVERLAY","SOFT_LIGHT","HARD_LIGHT",
        "LINEAR_LIGHT","VIVID_LIGHT","PIN_LIGHT","HARD_MIX","DIFFERENCE",
        "CLASSIC_DIFFERENCE","EXCLUSION","SUBTRACT","DIVIDE","HUE",
        "SATURATION","COLOR","LUMINOSITY","STENCIL_ALPHA","STENCIL_LUMA",
        "SILHOUETTE_ALPHA","SILHOUETTE_LUMA","ALPHA_ADD","LUMINESCENT_PREMUL"];
    try {
        for (i = 0; i < known.length; i++) {
            key = known[i];
            if (BlendingMode[key] !== undefined && BlendingMode[key] === value) return key;
        }
        for (key in BlendingMode) {
            if (BlendingMode.hasOwnProperty && !BlendingMode.hasOwnProperty(key)) continue;
            if (BlendingMode[key] === value) return String(key);
        }
    } catch (err) {}
    try {
        var representation = String(value);
        if (representation.indexOf("BlendingMode.") === 0) return representation.substring(13);
        // Some After Effects builds expose the unqualified enum name.
        if (typeof BlendingMode !== "undefined" && BlendingMode[representation] === value) return representation;
    } catch (err2) {}
    return null;
}
function aureffxBlendModeValue(data) {
    if (!data) return null;
    var name = data.blendName || "";
    try {
        if (name && /^[A-Z][A-Z0-9_]*$/.test(name) && BlendingMode[name] !== undefined) return BlendingMode[name];
    } catch (err) {}
    var legacy = data.blend;
    if (legacy === null || legacy === undefined || typeof legacy === "object") return null;
    if (typeof legacy === "number" && isFinite(legacy)) return legacy;
    if (typeof legacy === "string") {
        var key = legacy.replace(/^BlendingMode\./, "");
        try { if (/^[A-Z][A-Z0-9_]*$/.test(key) && BlendingMode[key] !== undefined) return BlendingMode[key]; } catch (err2) {}
    }
    return null;
}
function aureffxRestoreCapturedBlendingMode(layer, data) {
    var restored = aureffxBlendModeValue(data);
    if (restored === null || restored === undefined) return;
    try { layer.blendingMode = restored; } catch (err) {}
}

function aureffxLayerKind(layer) {
    try { if (layer.nullLayer === true) return "null"; } catch (e0) {}
    try { if (layer instanceof TextLayer) return "text"; } catch (e1) {}
    try {
        if (layer.source && layer.source.mainSource && layer.source.mainSource.color !== undefined) {
            return layer.adjustmentLayer === true ? "adjustment" : "solid";
        }
    } catch (e2) {}
    return "";
}

// Effects with custom property values (Curves, Looks and similar plugins) cannot
// be serialized losslessly into JSON. Use the AE project serializer and native
// layer copyToComp instead. Never silently write a partial JSON capture.
function aureffxRequiresNativeCapture(layers) {
    for (var i = 0; i < layers.length; i++) {
        var parade = null;
        try { parade = layers[i].property("ADBE Effect Parade"); } catch (pErr) {}
        if (!parade) continue;
        for (var j = 1; j <= parade.numProperties; j++) {
            var fx = null;
            try { fx = parade.property(j); } catch (fErr) {}
            if (!fx) continue;
            var match = "";
            try { match = String(fx.matchName || ""); } catch (mErr) {}
            // Third-party plugins can store values outside the public property API.
            if (match && match.indexOf("ADBE ") !== 0) return true;
            if (aureffxHasCustomProperties(fx, 0)) return true;
        }
    }
    return false;
}
function aureffxHasCustomProperties(group, depth) {
    if (!group || depth > 20) return false;
    try {
        if (group.propertyType === PropertyType.PROPERTY) {
            return group.propertyValueType === PropertyValueType.CUSTOM_VALUE ||
                   group.propertyValueType === PropertyValueType.NO_VALUE;
        }
        for (var i = 1; i <= group.numProperties; i++) {
            if (aureffxHasCustomProperties(group.property(i), depth + 1)) return true;
        }
    } catch (err) { return true; } // uncertain means fail toward native, not lossy JSON.
    return false;
}
function aureffxCaptureNativeSelectedLayers(outputPath, effectName, sourceComp, selected, anchorTime, links) {
    // An AE .aep can hold the ENTIRE active project even when the visible
    // capture composition only contains selected layers. Never put that full
    // project in the auto-upload queue. Save a temporary copy, REDUCE it to
    // the selected capture comp + required dependencies, then reopen the
    // original on-disk file without saving the reduced project over it.
    var original = null;
    try { original = app.project.file; } catch (fErr) {}
    if (!original || !original.exists)
        return "ERROR|Save your After Effects project before capturing Selected layers.";
    try {
        if (app.project.dirty !== false)
            return "ERROR|Save your After Effects project before capturing Selected layers.";
    } catch (dirtyErr) {
        return "ERROR|Cannot confirm that the After Effects project is saved; save it first.";
    }
    if (typeof app.project.reduceProject !== "function" || typeof app.open !== "function" || typeof app.project.close !== "function")
        return "ERROR|This After Effects version cannot isolate a native capture safely.";
    var nativeFile = new File(String(outputPath).replace(/\.aurefx$/i, ".aep"));
    if (String(nativeFile.fsName) === String(original.fsName))
        return "ERROR|Native snapshot path conflicts with the original project.";
    if (nativeFile.exists) return "ERROR|This native snapshot already exists. Choose another effect name.";
    var tmpComp = null, captured = [], count = selected.length;
    var failure = null, snapshotComplete = false, originalRestored = false;
    var safeName = String(nativeFile.displayName || nativeFile.name || "capture").replace(/[^a-zA-Z0-9_-]/g,"-").slice(0,70);
    var compName = "AFX_Native_Capture_" + safeName;
    try {
        tmpComp = app.project.items.addComp(compName, sourceComp.width, sourceComp.height,
            sourceComp.pixelAspect, Math.max(1, sourceComp.duration), sourceComp.frameRate);
        for (var i = count - 1; i >= 0; i--) {
            var nativeLayer = aureffxCopyLayerAndFind(selected[i], tmpComp);
            if (!nativeLayer) throw new Error("Could not preserve original plugin layer " + (i+1));
            captured.unshift(nativeLayer);
        }
        aureffxNativeRestoreLinks(captured, links);
        // This first Save As is LOCAL ONLY. Its temporary full-project state is
        // NEVER eligible for upload; the .aurefx descriptor is not written yet.
        app.project.save(nativeFile);
        // File > Reduce Project preserves only this composition plus dependencies
        // needed for its selected layers (footage/precomps/etc), not unrelated
        // project compositions. This deliberately changes ONLY the transient copy.
        app.project.reduceProject([tmpComp]);
        // A reduction must leave the captured composition intact.
        var foundCapture = false;
        for (var ci=1; ci<=app.project.numItems; ci++) {
            try {
                if (app.project.item(ci) === tmpComp) { foundCapture = true; break; }
            } catch (projectCheckErr) {}
        }
        if (!foundCapture) throw new Error("Native project reduction removed the selected capture.");
        app.project.save(nativeFile);
        if (!nativeFile.exists || nativeFile.length <= 0)
            throw new Error("Could not write the reduced native .aep project.");
        if (nativeFile.length > 200 * 1024 * 1024)
            throw new Error("Reduced native .aep exceeds the 200 MB synchronization limit.");
        snapshotComplete = true;
    } catch (captureErr) {
        failure = captureErr;
    } finally {
        // Do NOT call app.project.save(original) here: that would overwrite the
        // real customer's project with the reduced temporary project!
        // Reopening the original disk file restores the original composition.
        // A saved clean source is required above, to avoid loss of unsaved work.
        try {
            if (app.project && typeof app.project.close === "function")
                app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
            var restored = app.open(original);
            if (!restored || !app.project || !app.project.file ||
                String(app.project.file.fsName) !== String(original.fsName))
                throw new Error("Original project could not be verified after reopening.");
            originalRestored = true;
        } catch (reopenErr) {
            failure = new Error("Could not restore the original After Effects project. Reopen the saved original .aep manually before continuing: " + reopenErr);
        }
    }
    if (!originalRestored || failure || !snapshotComplete) {
        try { if (nativeFile.exists) nativeFile.remove(); } catch (cleanupErr) {}
        return "ERROR|" + String(failure || "Could not save the isolated native capture.");
    }
    // Only this descriptor can enter the automatic upload queue, and only after
    // the original was restored and the reduced snapshot was verified.
    var payload = {schema: 2, captureMode: "ae-native-project", name: String(effectName || "Custom Effect"),
        sourceAnchorTime: anchorTime, nativeProjectPath: String(nativeFile.fsName),
        captureCompName: compName, layerCount: count, nativeLayerFormat: "complete-ae-layer",
        reducedToSelectedLayers: true};
    var out = new File(outputPath);
    try {
        out.encoding = "UTF-8";
        if (!out.open("w")) throw new Error("Could not create the local custom effect file.");
        out.write(aureffxJsonStringify(payload)); out.close();
    } catch (writeErr) {
        try { out.close(); } catch (closeErr) {}
        try { nativeFile.remove(); } catch (cleanErr2) {}
        return "ERROR|" + String(writeErr);
    }
    return "OK|" + count + "|NATIVE";
}

// REV5: lossless capture for Text, Shape, Solid, Adjustment, Null and other AE
// layers that implement copyToComp. JSON cannot preserve TextDocument fonts,
// text animators, vector groups, masks, proprietary effects or every keyframe.
// Legacy schema 1 presets remain readable, but are no longer created.
function aureffxNativeSelectedIndex(selected, candidate) {
    if (!candidate) return -1;
    for (var i = 0; i < selected.length; i++) {
        if (selected[i] === candidate) return i;
        try {
            if (selected[i].id !== undefined && candidate.id !== undefined && selected[i].id === candidate.id) return i;
        } catch (idErr) {}
    }
    return -1;
}
function aureffxNativeSelectionLinks(selected) {
    // An unselected parent or matte would otherwise be lost when the subset of
    // layers is copied. Reject explicitly rather than silently corrupt motion.
    var parentIndices = [], matteIndices = [], matteTypes = [];
    for (var i = 0; i < selected.length; i++) {
        var layer = selected[i], parent = null, matte = null;
        if (!layer || typeof layer.copyToComp !== "function")
            return { error: "Selected layer cannot be copied natively. Please select a supported After Effects layer." };
        try { parent = layer.parent; } catch (parentErr) {}
        var pIndex = aureffxNativeSelectedIndex(selected, parent);
        if (parent && pIndex < 0)
            return { error: "Select the parent layer as well to preserve parenting." };
        parentIndices.push(pIndex);
        try { matte = layer.trackMatteLayer; } catch (matteErr) {}
        var matteIndex = aureffxNativeSelectedIndex(selected, matte);
        if (matte && matteIndex < 0)
            return { error: "Select the track matte layer as well to preserve the matte." };
        matteIndices.push(matteIndex);
        var matteType = null;
        try { if (matteIndex >= 0) matteType = layer.trackMatteType; } catch (typeErr) {}
        matteTypes.push(matteType);
        try {
            if (layer.hasTrackMatte === true && !matte)
                return { error: "Could not identify the track matte. Select the matte layer as well." };
        } catch (hasMatteErr) {}
    }
    return { parentIndices: parentIndices, matteIndices: matteIndices, matteTypes: matteTypes };
}
function aureffxNativeRestoreLinks(copied, links) {
    for (var i = 0; i < copied.length; i++) {
        var parentIndex = links.parentIndices[i];
        if (parentIndex === undefined || parentIndex < 0) continue;
        var child = copied[i], parent = copied[parentIndex];
        if (!child || !parent) throw new Error("Cannot restore parent layer.");
        if (typeof child.setParentWithJump === "function") child.setParentWithJump(parent);
        else child.parent = parent;
    }
    for (var j = 0; j < copied.length; j++) {
        var matteIndex = links.matteIndices[j];
        if (matteIndex === undefined || matteIndex < 0) continue;
        var target = copied[j], source = copied[matteIndex];
        if (!target || !source || typeof target.setTrackMatte !== "function")
            throw new Error("Cannot restore the track matte on this After Effects version.");
        var mode = links.matteTypes[j];
        if (mode === null || mode === undefined)
            throw new Error("Track matte type is unavailable; could not preserve the matte.");
        target.setTrackMatte(source, mode);
        try {
            if (target.trackMatteLayer && target.trackMatteLayer !== source)
                throw new Error("Could not verify the restored track matte.");
        } catch (matteVerifyErr) { throw matteVerifyErr; }
    }
}
function aureffxCaptureSelectedLayers(outputPath, effectName) {
    if (!app.project) return "ERROR|No project is open.";
    var comp = app.project.activeItem;
    if (!aureffxIsComp(comp)) return "ERROR|Open the composition containing the effect.";
    var selected = comp.selectedLayers;
    if (!selected || !selected.length) return "ERROR|Select the effect layers before saving.";
    var links = aureffxNativeSelectionLinks(selected);
    if (links.error) return "ERROR|" + links.error;
    var anchorTime = null;
    for (var i = 0; i < selected.length; i++) {
        var marker = null;
        try { marker = selected[i].property("ADBE Marker") || selected[i].property("Marker"); } catch (e0) {}
        if (!marker) continue;
        try {
            for (var k = 1; k <= marker.numKeys; k++) {
                var at = marker.keyTime(k);
                if (anchorTime === null || at > anchorTime) anchorTime = at;
            }
        } catch (e1) {}
    }
    if (anchorTime === null) {
        for (var j = 0; j < selected.length; j++) {
            try {
                if (anchorTime === null || selected[j].inPoint < anchorTime) anchorTime = selected[j].inPoint;
            } catch (e2) {}
        }
    }
    if (anchorTime === null) anchorTime = comp.time;
    return aureffxCaptureNativeSelectedLayers(outputPath, effectName, comp, selected, anchorTime, links);
}

function aureffxFindChildProperty(group, data) {
    var p = null, i;
    try { p = group.property(data.matchName); } catch (e0) {}
    if (!p) {
        try { p = group.property(data.name); } catch (e1) {}
    }
    if (!p && group.canAddProperty) {
        try { p = group.addProperty(data.matchName); } catch (e2) {}
    }
    return p;
}

function aureffxApplySerializedProperty(group, data, playhead) {
    if (!group || !data) return;
    var prop = aureffxFindChildProperty(group, data);
    if (!prop) return;
    var i;

    if (data.propertyType === PropertyType.PROPERTY || (!data.children && (data.value !== undefined || data.keys))) {
        try {
            if (data.keys && data.keys.length) {
                // Restore every value before interpolation. Inserting adjacent
                // keys after easing can reset custom Graph Editor handles.
                var restored = [], keyTime, keyIndex;
                for (i = 0; i < data.keys.length; i++) {
                    try {
                        keyTime = playhead + Number(data.keys[i].t || 0);
                        if (!isFinite(keyTime)) continue;
                        prop.setValueAtTime(keyTime, data.keys[i].v);
                        keyIndex = prop.nearestKeyIndex(keyTime);
                        if (Math.abs(prop.keyTime(keyIndex) - keyTime) < 0.00001) {
                            restored.push({ index: keyIndex, style: data.keys[i].interpolation || null });
                        }
                    } catch (kerr) {}
                }
                for (i = 0; i < restored.length; i++) {
                    aureffxRestoreKeyframeInterpolation(prop, restored[i].index, restored[i].style);
                }
                for (i = 0; i < restored.length; i++) {
                    aureffxRestoreKeyframeStyle(prop, restored[i].index, restored[i].style);
                }
            } else if (data.value !== undefined) {
                try { prop.setValue(data.value); } catch (verr) {}
            }
        } catch (e0) {}
        try {
            if (data.expression && prop.canSetExpression) {
                prop.expression = data.expression;
                prop.expressionEnabled = true;
            }
        } catch (e1) {}
        return;
    }

    if (data.children) {
        for (i = 0; i < data.children.length; i++) aureffxApplySerializedProperty(prop, data.children[i], playhead);
    }
}

function aureffxCreateCapturedLayer(comp, data) {
    var layer = null;
    if (data.kind === "null") {
        layer = comp.layers.addNull(Math.max(0.1, Number(data.outPoint - data.inPoint)));
    } else if (data.kind === "text") {
        layer = comp.layers.addText(String(data.text || ""));
    } else if (data.kind === "solid" || data.kind === "adjustment") {
        var color = data.color && data.color.length === 3 ? data.color : [0,0,0];
        layer = comp.layers.addSolid(
            color,
            String(data.name || "Custom Effect"),
            Math.max(1, Number(data.width || comp.width)),
            Math.max(1, Number(data.height || comp.height)),
            Number(data.pixelAspect || comp.pixelAspect),
            Math.max(0.1, Number(data.outPoint - data.inPoint))
        );
    }
    if (!layer) return null;
    try { layer.name = String(data.name || layer.name); } catch (e0) {}
    try { layer.adjustmentLayer = data.adjustment === true; } catch (e1) {}
    try { layer.threeDLayer = data.threeD === true; } catch (e2) {}
    aureffxRestoreCapturedBlendingMode(layer, data);
    try { layer.enabled = data.enabled !== false; } catch (e4) {}
    return layer;
}

// Native project snapshots let AE reconstruct proprietary plug-in state and
// animated CUSTOM_VALUE controls, which cannot be restored with setValue().
// A single named project folder is kept under Aureffx instead of leaking the
// local snapshot filename/UUID into the AE Project panel.
function aureffxNativeVisibleFolderName(name) {
    var label = String(name || "Custom Effect").replace(/^\s+|\s+$/g, "");
    label = label.replace(/[\\\/\r\n\t]/g, "-").replace(/[\x00-\x1f]/g, "");
    return label.slice(0, 96) || "Custom Effect";
}
function aureffxNativeLegacyRootFolder(foundComp) {
    // Only migrate legacy folders previously created by the native snapshot
    // importer. Do not move an arbitrary folder from the user's own project.
    var cursor = foundComp, parent = null;
    try { parent = cursor.parentFolder; } catch (e0) { return null; }
    while (parent && parent !== app.project.rootFolder) {
        cursor = parent;
        try { parent = cursor.parentFolder; } catch (e1) { return null; }
    }
    if (parent !== app.project.rootFolder || !aureffxIsFolder(cursor)) return null;
    return /^custom[-_]/i.test(String(cursor.name || "")) ? cursor : null;
}
function aureffxFindOrganizedNativeComp(aureffxRoot, folderName, captureCompName) {
    // Do not resolve globally: a different project or an older copy may hold
    // a composition with the same user-visible name.
    for (var i = 1; i <= aureffxRoot.numItems; i++) {
        var candidate = aureffxRoot.item(i);
        if (!aureffxIsFolder(candidate) || candidate.name !== folderName) continue;
        var comp = aureffxFindComp(candidate, captureCompName);
        if (comp) return { source: comp, folder: candidate };
    }
    return null;
}
function aureffxOrganizeNativeProjectFolder(imported, aureffxRoot, existingFolder, visibleName) {
    if (!imported || !aureffxIsFolder(imported)) throw new Error("Native project did not return an import folder.");
    if (existingFolder) {
        // Keep just one Aureffx/<effect name> container if a catalog or prior
        // custom effect with that name is already present. Do not flatten
        // project items because AE compositions can reference nested assets.
        imported.name = "Native source";
        imported.parentFolder = existingFolder;
    } else {
        // Reuse the folder returned by importFile, avoiding another wrapper.
        imported.name = visibleName;
        imported.parentFolder = aureffxRoot;
    }
}
function aureffxApplyNativeCustomStack(payload, destination, effectName, presetPath) {
    // REV8: imported cloud presets must resolve the companion beside the
    // downloaded .aurefx. Do not rely on absolute source-PC paths embedded
    // in old schema-2 descriptors. Local originals continue to work.
    var nativeFile = new File(String(presetPath || "").replace(/\.aurefx$/i, ".aep"));
    if (!nativeFile.exists) nativeFile = new File(String(payload.nativeProjectPath || ""));
    if (!nativeFile.exists) return "ERROR|Native effect project is missing. Restore the .aep file next to this My Effects preset.";
    if (String(nativeFile.name || "").toLowerCase().slice(-4) !== ".aep")
        return "ERROR|Invalid native effect project.";
    var captureName = String(payload.captureCompName || "");
    if (!/^AFX_Native_Capture_/.test(captureName))
        return "ERROR|Invalid native My Effects capture identifier.";
    var visibleName = aureffxNativeVisibleFolderName(effectName || payload.name);
    var root = aureffxGetLibraryRoot();
    var organized = aureffxFindOrganizedNativeComp(root, visibleName, captureName);
    var source = organized ? organized.source : null;
    var effectFolder = organized ? organized.folder : aureffxFindDirectFolder(root, visibleName);
    if (!source) {
        // Upgrade an already-imported REV1-REV3 folder in place. Only an
        // exact native capture match under a technical custom-* root is moved.
        var oldSource = aureffxFindComp(app.project.rootFolder, captureName);
        var oldFolder = oldSource ? aureffxNativeLegacyRootFolder(oldSource) : null;
        if (oldFolder) {
            try {
                aureffxOrganizeNativeProjectFolder(oldFolder, root, effectFolder, visibleName);
                source = oldSource;
            } catch (organizeOldErr) {
                return "ERROR|Could not organize the existing My Effects project: " + organizeOldErr.toString();
            }
        }
    }
    if (!source) {
        try {
            var opts = new ImportOptions(nativeFile);
            opts.importAs = ImportAsType.PROJECT;
            var imported = app.project.importFile(opts);
            if (!imported || !aureffxIsFolder(imported))
                return "ERROR|Could not import the native My Effects project folder.";
            // Find inside this import only (never an unrelated project comp).
            source = aureffxFindComp(imported, captureName);
            if (!source) return "ERROR|Native My Effects composition was not found in the saved project.";
            aureffxOrganizeNativeProjectFolder(imported, root, effectFolder, visibleName);
        } catch (impErr) { return "ERROR|Could not import or organize native My Effects project: " + impErr.toString(); }
    }
    if (!source || !aureffxIsComp(source)) return "ERROR|Native My Effects composition was not found in the saved project.";
    var savedTime = destination.time, shift = savedTime - Number(payload.sourceAnchorTime || 0), copied = [];
    AFXP.beginUndo("Aureffx - " + String(effectName || payload.name || "Custom Effect"));
    try {
        // Top-to-bottom copy/arrange like native .aep Effect templates.
        for (var i = 1; i <= source.numLayers; i++) {
            var newLayer = aureffxCopyLayerAndFind(source.layer(i), destination);
            if (!newLayer) throw new Error("Could not transfer native layer " + i);
            aureffxShiftLayer(newLayer, shift);
            if (newLayer.adjustmentLayer === true) aureffxApplyAdjustmentLabel(newLayer);
            copied.push(newLayer);
        }
        aureffxOrderAtTop(copied);
        // Parent/track-matte relationships copied from a different comp may
        // have stale references. Restore relationships within the new stack.
        var sourceLayers = [];
        for (var li = 1; li <= source.numLayers; li++) sourceLayers.push(source.layer(li));
        var dependencies = aureffxNativeSelectionLinks(sourceLayers);
        if (dependencies.error) throw new Error(dependencies.error);
        aureffxNativeRestoreLinks(copied, dependencies);
        destination.time = savedTime;
        AFXP.endUndo();
        return "OK|" + copied.length + "|NATIVE";
    } catch (err) {
        for (var j = 0; j < copied.length; j++) { try { copied[j].remove(); } catch (cleanupErr) {} }
        try { AFXP.endUndo(); } catch (undoErr) {}
        return "ERROR|" + err.toString();
    }
}

function aureffxApplyCustomStack(filePath, effectName) {
    var perfStart = new Date().getTime(), perfRead = 0, perfCreate = 0;
    if (!app.project) return "ERROR|No project is open.";
    var comp = app.project.activeItem;
    if (!aureffxIsComp(comp)) return "ERROR|Open the destination composition.";

    var f = new File(filePath), payload;
    if (!f.exists) return "ERROR|Custom effect file not found.";
    try {
        f.encoding = "UTF-8";
        if (!f.open("r")) return "ERROR|Could not open the custom effect file.";
        payload = aureffxJsonParse(f.read());
        f.close();
        perfRead = new Date().getTime() - perfStart;
    } catch (readErr) {
        try { f.close(); } catch (closeErr) {}
        return "ERROR|Invalid custom effect file.";
    }
    if (payload && payload.schema === 2 && payload.captureMode === "ae-native-project")
        return aureffxApplyNativeCustomStack(payload, comp, effectName, filePath);
    if (!payload || !payload.layers || !payload.layers.length) return "ERROR|This custom effect has no layers.";

    var playhead = comp.time, created = [], i, data, layer, parade, marker, m;

    AFXP.beginUndo("Aureffx - " + String(effectName || payload.name || "Custom Effect"));
    try {
        var perfCreateStart = new Date().getTime();
        // Create from bottom to top so the saved top-to-bottom order is preserved.
        for (i = payload.layers.length - 1; i >= 0; i--) {
            data = payload.layers[i];
            layer = aureffxCreateCapturedLayer(comp, data);
            aureffxApplyAdjustmentLabel(layer);
            if (!layer) throw new Error("Unsupported captured layer: " + data.name);

            try { layer.startTime = playhead + Number(data.start || 0); } catch (e0) {}
            try { layer.inPoint = playhead + Number(data.inPoint || 0); } catch (e1) {}
            try { layer.outPoint = playhead + Number(data.outPoint || 0); } catch (e2) {}

            try {
                if (data.transform && data.transform.children) {
                    var tr = layer.property("ADBE Transform Group");
                    for (var t = 0; t < data.transform.children.length; t++) {
                        aureffxApplySerializedProperty(tr, data.transform.children[t], playhead);
                    }
                }
            } catch (e3) {}

            try {
                parade = layer.property("ADBE Effect Parade");
                if (parade && data.effects) {
                    for (var x = 0; x < data.effects.length; x++) {
                        var fxData = data.effects[x], fx = null;
                        try { fx = parade.addProperty(fxData.matchName); } catch (fxErr) {}
                        if (fx) {
                            try { fx.name = fxData.name || fx.name; } catch (fxNameErr) {}
                            if (fxData.children) {
                                for (var fp = 0; fp < fxData.children.length; fp++) aureffxApplySerializedProperty(fx, fxData.children[fp], playhead);
                            }
                        }
                    }
                }
            } catch (e4) {}

            try {
                marker = layer.property("ADBE Marker") || layer.property("Marker");
                if (marker && data.markers) {
                    for (m = 0; m < data.markers.length; m++) {
                        var mv = new MarkerValue(String(data.markers[m].comment || ""));
                        try { mv.duration = Number(data.markers[m].duration || 0); } catch (durErr) {}
                        marker.setValueAtTime(playhead + Number(data.markers[m].t || 0), mv);
                    }
                }
            } catch (e5) {}

            aureffxRestoreCapturedBlendingMode(layer, data);
            created[i] = layer;
        }

        for (i = 0; i < payload.layers.length; i++) {
            try {
                if (payload.layers[i].parentIndex >= 0 && created[payload.layers[i].parentIndex]) {
                    created[i].parent = created[payload.layers[i].parentIndex];
                }
            } catch (parentErr) {}
        }

        for (i = 0; i < payload.layers.length; i++) {
            // Restore after hierarchy assignment to preserve explicit source modes.
            if (created[i]) aureffxRestoreCapturedBlendingMode(created[i], payload.layers[i]);
        }
        comp.time = playhead;
        AFXP.endUndo();
        perfCreate = new Date().getTime() - perfCreateStart;
        return "OK|" + created.length + "|PERF=read " + perfRead + "ms · rebuild " + perfCreate + "ms";
    } catch (err) {
        try { AFXP.endUndo(); } catch (undoErr) {}
        return "ERROR|" + err.toString();
    }
}

function aureffxApplyCustomPreset(filePath, effectName) {
    if (!app.project) return "ERROR|No project is open.";
    var comp = app.project.activeItem;
    if (!aureffxIsComp(comp)) return "ERROR|Open the destination composition.";
    var selected = comp.selectedLayers;
    if (!selected || selected.length !== 1) return "ERROR|Select exactly one layer before applying this .ffx preset.";
    var file = new File(filePath);
    if (!file.exists) return "ERROR|Preset file not found.";

    AFXP.beginUndo("Aureffx - " + String(effectName || "Custom Preset"));
    try {
        AFXP.begin("configure.applyPreset");
        selected[0].applyPreset(file);
        AFXP.end("configure.applyPreset");
        AFXP.endUndo();
        return "OK|1";
    } catch (err) {
        try { AFXP.endUndo(); } catch (undoErr) {}
        return "ERROR|" + err.toString();
    }
}


function aureffxPurgeAllCaches() {
    try {
        if (typeof PurgeTarget === "undefined" || PurgeTarget.ALL_CACHES === undefined) {
            return "ERROR|Purge is not available in this After Effects version.";
        }
        app.purge(PurgeTarget.ALL_CACHES);
        return "OK|After Effects cache cleared.";
    } catch (err) {
        return "ERROR|" + err.toString();
    }
}


// ============================================================================
// AUREFFX APPLY TRANSACTION WRAPPERS  (must stay at the END of host.jsx)
// ----------------------------------------------------------------------------
// Production keeps only transaction snapshots for the panel's Undo Apply button.
// Profiling/timing/journal payloads are intentionally removed.
// ============================================================================
(function () {
    var G = $.global;
    function entry(name, effectNameArg) {
        var orig = G[name];
        if (typeof orig !== "function") return;
        G[name] = function () {
            var tx = null, ok = false, r;
            try { tx = AUREFFX_APPLY_TX.snapshot(arguments[effectNameArg]); } catch (txStartErr) { tx = null; }
            try { r = orig.apply(this, arguments); }
            catch (e) {
                try { AUREFFX_APPLY_TX.finish(tx, false); } catch (txRollbackErr) {}
                throw e;
            }
            try { ok = String(r || "").split("|")[0] === "OK"; } catch (okErr) { ok = false; }
            try { AUREFFX_APPLY_TX.finish(tx, ok); } catch (txFinishErr) {}
            return r;
        };
    }
    entry("aureffxApplyEffect", 2);
    entry("aureffxApplyAdjustmentEffect", 2);
    entry("aureffxApplyMarkedEffect", 2);
    entry("aureffxApplyDistortionProTemplate", 2);
    entry("aureffxApplySkinTemplate", 2);
    entry("aureffxApplyCustomPreset", 1);
    entry("aureffxApplyCustomStack", 1);
})();
