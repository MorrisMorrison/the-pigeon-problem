import { LEVELS } from '../src/levels';
import { balance } from './balance';
import { EXPECTED } from './expected';

balance(LEVELS[2], { ...EXPECTED[2], parts: ['mistakes'] });
