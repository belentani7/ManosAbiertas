import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../..', import.meta.url));
const paths = ['campus/belentani-edu-terminal.js', 'assets/belentani-edu-terminal.js', 'public/campus/belentani-edu-terminal.js', 'public/assets/belentani-edu-terminal.js'];
const source = readFileSync(resolve(root, paths[0]), 'utf8');
const context = vm.createContext({});
vm.runInContext(source, context);
const engine = context.BelentaniEduTerminalEngine.createEngine({ get: (_key, fallback) => fallback, set() {} });

test('terminal mirrors publish the same executable engine', () => {
  for (const path of paths) assert.equal(readFileSync(resolve(root,path),'utf8'), source, path);
});
for (const input of ['42','4294967296','-42','9007199254740993','0','+001','-000','123456789012345678901234567890']) {
  test(`decimal conversion is exact for ${input}`, async () => {
    const n = BigInt(input), sign = n < 0n ? '-' : '', abs = n < 0n ? -n : n;
    const result = await engine.execute(`code bin ${input}`);
    assert.equal(result.lines[0], `Decimal: ${n}  |  Binário: ${sign}0b${abs.toString(2)}  |  Hex: ${sign}0x${abs.toString(16).toUpperCase()}  |  Octal: ${sign}0o${abs.toString(8)}`);
  });
}
for (const input of ['12abc','1.5','2 extra','','1'.repeat(129)]) {
  test(`rejects invalid decimal syntax (${input.length} characters)`, async () => {
    const result = await engine.execute(`code binary ${input}`);
    assert.match(result.lines[0], /número inteiro decimal de até 128 dígitos/);
  });
}
