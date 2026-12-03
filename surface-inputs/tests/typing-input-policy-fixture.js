'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const base='359b81fdedc1c43edd6700d3317b2cc5bc16e7e9';
const original=()=>execFileSync('git',['show',base+':surface-inputs-dev/keyboard/script.js'],{encoding:'utf8'});
function block(source,name){const start=source.indexOf('    function '+name+'(');assert(start>=0,name);const end=source.indexOf('\n    }',start);assert(end>=0,name);return source.slice(start,end+6);}
function pairs(){const before=original();const changes=[];
 for(const [name,after]of Object.entries({
 getAutocorrectMode:"    function getAutocorrectMode() {\n        return AUTOCORRECT_MODE.OFF;\n    }",
 updateAutocorrectRadioButtons:'    function updateAutocorrectRadioButtons() {\n        document.querySelectorAll(\'input[name="autocorrect-mode"]\').forEach(radio => {\n            radio.checked = radio.value === \'off\';\n        });\n    }',
 setAutocorrectRadioButtonsEnabled:'    function setAutocorrectRadioButtonsEnabled(enabled) {\n        const autocorrectRadios = document.querySelectorAll(\'input[name="autocorrect-mode"]\');\n        autocorrectRadios.forEach(radio => {\n            radio.disabled = !enabled || radio.value !== \'off\';\n        });\n    }',
 configureInputArea:"    function configureInputArea() {\n        inputArea.setAttribute('spellcheck', 'false');\n        inputArea.setAttribute('autocorrect', 'off');\n        inputArea.setAttribute('autocomplete', 'off');\n        inputArea.setAttribute('autocapitalize', 'off');\n        updateAutocorrectRadioButtons(AUTOCORRECT_MODE.OFF);\n    }"
 }))changes.push([block(before,name),after]);
 for(const [name,file]of [['practice','practice.txt'],['natural-language','nat_lang_no_punc.txt'],['natural-language-punct','nat_lang_with_cap_punc.txt']]){
  const old="        '"+name+"': {\n            file: 'prompts/"+file+"',\n            autocorrect: AUTOCORRECT_MODE.SYSTEM";
  changes.push([old,old.replace('AUTOCORRECT_MODE.SYSTEM','AUTOCORRECT_MODE.OFF')]);
 }
 changes.push(['    // Track user-selected autocorrect mode (initialize with SYSTEM as default)\n    let userSelectedAutocorrectMode = AUTOCORRECT_MODE.SYSTEM;','    // Typing tasks start with all automatic correction disabled.\n    let userSelectedAutocorrectMode = AUTOCORRECT_MODE.OFF;']);
 changes.push(['                    const datasetAutocorrectMode = config ? config.autocorrect : AUTOCORRECT_MODE.SYSTEM;','                    const datasetAutocorrectMode = config ? config.autocorrect : AUTOCORRECT_MODE.OFF;']);
 changes.push(["        const autocorrectParam = getURLParameter('autocorrect');\n        if (autocorrectParam !== null) {\n            const modeUpper = autocorrectParam.toUpperCase();\n            if (AUTOCORRECT_MODE[modeUpper]) {\n                userSelectedAutocorrectMode = AUTOCORRECT_MODE[modeUpper];\n                updateAutocorrectRadioButtons(userSelectedAutocorrectMode);\n                configureInputArea();\n            }\n        }","        const autocorrectParam = getURLParameter('autocorrect');\n        if (autocorrectParam !== null) {\n            userSelectedAutocorrectMode = AUTOCORRECT_MODE.OFF;\n            updateAutocorrectRadioButtons(AUTOCORRECT_MODE.OFF);\n            configureInputArea();\n        }"]);
 return changes;
}
function replaceOnce(source,from,to){assert.equal(source.split(from).length,2,'exact configuration hunk must occur once');return source.replace(from,to);}
function expected(){return pairs().reduce((s,[old,next])=>replaceOnce(s,old,next),original());}
function restoreAutocorrectConfiguration(source){return pairs().reduce((s,[old,next])=>replaceOnce(s,next,old),source);}
module.exports={base,original,block,expected,restoreAutocorrectConfiguration};
