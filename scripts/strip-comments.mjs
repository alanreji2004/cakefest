import fs from 'node:fs';
import path from 'node:path';

function stripJsComments(code) {
  let result = '';
  let i = 0;
  const len = code.length;

  let prevNonWhitespace = '';

  const isRegexPrecedingChar = (ch, lastWord) => {
    if (['return', 'typeof', 'case', 'delete', 'void', 'throw', 'new', 'in', 'instanceof'].includes(lastWord)) {
      return true;
    }
    return ['=', '(', '[', ',', ':', ';', '!', '&', '|', '?', '{', '}', '~', '^', '+', '-', '*', '%', '<', '>'].includes(ch);
  };

  let lastWord = '';

  while (i < len) {
    const ch = code[i];
    const next = i + 1 < len ? code[i + 1] : '';

    // Check for JSX comments: {/* ... */}
    if (ch === '{' && next === '/' && i + 2 < len && code[i + 2] === '*') {
      const endIdx = code.indexOf('*/}', i + 3);
      if (endIdx !== -1) {
        i = endIdx + 3;
        continue;
      }
    }

    // Check for string literal: single quote
    if (ch === "'") {
      let str = "'";
      i++;
      while (i < len) {
        const c = code[i];
        str += c;
        if (c === '\\' && i + 1 < len) {
          i++;
          str += code[i];
        } else if (c === "'") {
          break;
        }
        i++;
      }
      i++;
      result += str;
      prevNonWhitespace = "'";
      lastWord = '';
      continue;
    }

    // Check for string literal: double quote
    if (ch === '"') {
      let str = '"';
      i++;
      while (i < len) {
        const c = code[i];
        str += c;
        if (c === '\\' && i + 1 < len) {
          i++;
          str += code[i];
        } else if (c === '"') {
          break;
        }
        i++;
      }
      i++;
      result += str;
      prevNonWhitespace = '"';
      lastWord = '';
      continue;
    }

    // Check for template string literal: backtick
    if (ch === '`') {
      let str = '`';
      i++;
      let depth = 0;
      while (i < len) {
        const c = code[i];
        str += c;
        if (c === '\\' && i + 1 < len) {
          i++;
          str += code[i];
        } else if (c === '$' && i + 1 < len && code[i + 1] === '{') {
          str += '{';
          i += 2;
          depth++;
          // Parse inside template expression
          let exprContent = '';
          while (i < len && depth > 0) {
            const expCh = code[i];
            if (expCh === '{') depth++;
            else if (expCh === '}') depth--;
            exprContent += expCh;
            i++;
          }
          // Process inner expression recursively or keep as is
          str += exprContent;
          continue;
        } else if (c === '`' && depth === 0) {
          break;
        }
        i++;
      }
      i++;
      result += str;
      prevNonWhitespace = '`';
      lastWord = '';
      continue;
    }

    // Check for line comment: //
    if (ch === '/' && next === '/') {
      // Find end of line
      const nextNewline = code.indexOf('\n', i + 2);
      if (nextNewline !== -1) {
        i = nextNewline; // keep the newline
      } else {
        i = len;
      }
      continue;
    }

    // Check for block comment: /* ... */
    if (ch === '/' && next === '*') {
      const endBlock = code.indexOf('*/', i + 2);
      if (endBlock !== -1) {
        i = endBlock + 2;
      } else {
        i = len;
      }
      continue;
    }

    // Check for RegExp: /.../
    if (ch === '/' && isRegexPrecedingChar(prevNonWhitespace, lastWord)) {
      let regexStr = '/';
      i++;
      let inCharClass = false;
      while (i < len) {
        const c = code[i];
        regexStr += c;
        if (c === '\\' && i + 1 < len) {
          i++;
          regexStr += code[i];
        } else if (c === '[' && !inCharClass) {
          inCharClass = true;
        } else if (c === ']' && inCharClass) {
          inCharClass = false;
        } else if (c === '/' && !inCharClass) {
          break;
        }
        i++;
      }
      i++;
      // Consume regex flags (g, i, m, s, u, y, d)
      while (i < len && /[a-z]/i.test(code[i])) {
        regexStr += code[i];
        i++;
      }
      result += regexStr;
      prevNonWhitespace = '/';
      lastWord = '';
      continue;
    }

    if (!/\s/.test(ch)) {
      prevNonWhitespace = ch;
      if (/[a-zA-Z0-9_$]/.test(ch)) {
        lastWord += ch;
      } else {
        lastWord = '';
      }
    } else if (ch === '\n') {
      lastWord = '';
    }

    result += ch;
    i++;
  }

  // Clean up excess blank lines: more than 2 consecutive blank lines -> 1 blank line
  return result
    .split('\n')
    .map(line => line.replace(/[ \t]+$/, '')) // trim trailing whitespace
    .filter((line, idx, arr) => {
      // filter out empty lines that only contained deleted JSX comments if previous was also blank
      if (line.trim() === '' && arr[idx - 1]?.trim() === '') {
        return false;
      }
      return true;
    })
    .join('\n');
}

function stripCssComments(code) {
  let result = '';
  let i = 0;
  const len = code.length;

  while (i < len) {
    const ch = code[i];
    const next = i + 1 < len ? code[i + 1] : '';

    if (ch === "'" || ch === '"') {
      const quote = ch;
      result += quote;
      i++;
      while (i < len) {
        const c = code[i];
        result += c;
        if (c === '\\' && i + 1 < len) {
          i++;
          result += code[i];
        } else if (c === quote) {
          break;
        }
        i++;
      }
      i++;
      continue;
    }

    if (ch === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      if (end !== -1) {
        i = end + 2;
      } else {
        i = len;
      }
      continue;
    }

    result += ch;
    i++;
  }

  return result
    .split('\n')
    .map(line => line.replace(/[ \t]+$/, ''))
    .filter((line, idx, arr) => !(line.trim() === '' && arr[idx - 1]?.trim() === ''))
    .join('\n');
}

function stripHtmlComments(code) {
  return code.replace(/<!--[\s\S]*?-->/g, '');
}

function stripRulesComments(code) {
  let result = '';
  let i = 0;
  const len = code.length;

  while (i < len) {
    const ch = code[i];
    const next = i + 1 < len ? code[i + 1] : '';

    if (ch === "'" || ch === '"') {
      const quote = ch;
      result += quote;
      i++;
      while (i < len) {
        const c = code[i];
        result += c;
        if (c === '\\' && i + 1 < len) {
          i++;
          result += code[i];
        } else if (c === quote) {
          break;
        }
        i++;
      }
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      const nextNewline = code.indexOf('\n', i + 2);
      if (nextNewline !== -1) {
        i = nextNewline;
      } else {
        i = len;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      if (end !== -1) {
        i = end + 2;
      } else {
        i = len;
      }
      continue;
    }

    result += ch;
    i++;
  }

  return result
    .split('\n')
    .map(line => line.replace(/[ \t]+$/, ''))
    .filter((line, idx, arr) => !(line.trim() === '' && arr[idx - 1]?.trim() === ''))
    .join('\n');
}

function stripEnvComments(code) {
  return code
    .split('\n')
    .map(line => {
      const trimmed = line.trim();
      if (trimmed.startsWith('#')) return '';
      // If there is an inline comment after a space
      const hashIndex = line.indexOf(' #');
      if (hashIndex !== -1) {
        return line.substring(0, hashIndex).trimEnd();
      }
      return line;
    })
    .filter((line, idx, arr) => !(line.trim() === '' && arr[idx - 1]?.trim() === ''))
    .join('\n');
}

// Process files
const rootDir = process.cwd();
const filesToProcess = [];

function scanDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== 'dist' && entry.name !== '.git') {
        scanDir(fullPath);
      }
    } else {
      const ext = path.extname(entry.name);
      if (['.js', '.jsx', '.css', '.html', '.rules'].includes(ext) || entry.name.startsWith('.env')) {
        filesToProcess.push(fullPath);
      }
    }
  }
}

scanDir(rootDir);

console.log(`Found ${filesToProcess.length} candidate files to process.`);

let totalModified = 0;

for (const filePath of filesToProcess) {
  const content = fs.readFileSync(filePath, 'utf8');
  let newContent = content;
  const ext = path.extname(filePath);
  const baseName = path.basename(filePath);

  if (ext === '.js' || ext === '.jsx') {
    newContent = stripJsComments(content);
  } else if (ext === '.css') {
    newContent = stripCssComments(content);
  } else if (ext === '.html') {
    newContent = stripHtmlComments(content);
  } else if (ext === '.rules') {
    newContent = stripRulesComments(content);
  } else if (baseName === '.env' || baseName === '.env.example') {
    newContent = stripEnvComments(content);
  }

  if (newContent !== content) {
    fs.writeFileSync(filePath, newContent, 'utf8');
    const relPath = path.relative(rootDir, filePath);
    console.log(`Stripped comments from: ${relPath}`);
    totalModified++;
  }
}

console.log(`\nSuccessfully stripped comments from ${totalModified} files.`);
