export class QuotationMath {
  private static readonly INTERNAL_SCALE = 8;
  private static readonly INTERNAL_FACTOR = 100000000n; // 10^8

  static parse(val: string | number): bigint {
    const str = typeof val === 'number' ? val.toFixed(QuotationMath.INTERNAL_SCALE) : val.trim();
    if (!str || str === 'NaN') {
      return 0n;
    }

    const isNegative = str.startsWith('-');
    const cleanStr = isNegative || str.startsWith('+') ? str.slice(1) : str;
    const parts = cleanStr.split('.');
    const intPart = parts[0] ? BigInt(parts[0]) : 0n;
    let fracStr = parts[1] ?? '';

    if (fracStr.length > QuotationMath.INTERNAL_SCALE) {
      fracStr = fracStr.slice(0, QuotationMath.INTERNAL_SCALE);
    } else {
      fracStr = fracStr.padEnd(QuotationMath.INTERNAL_SCALE, '0');
    }

    const fracPart = BigInt(fracStr);
    const total = intPart * QuotationMath.INTERNAL_FACTOR + fracPart;
    return isNegative ? -total : total;
  }

  static format(val: bigint, decimals = 2): string {
    const rounded = QuotationMath.roundHalfEven(val, decimals);
    const isNegative = rounded < 0n;
    const absVal = isNegative ? -rounded : rounded;

    const integerUnits = absVal / QuotationMath.INTERNAL_FACTOR;

    if (decimals === 0) {
      return (isNegative ? '-' : '') + integerUnits.toString();
    }

    const remainder = absVal % QuotationMath.INTERNAL_FACTOR;
    const divisor = 10n ** BigInt(QuotationMath.INTERNAL_SCALE - decimals);
    const fracVal = remainder / divisor;
    const formattedFrac = fracVal.toString().padStart(decimals, '0');

    return `${isNegative ? '-' : ''}${integerUnits.toString()}.${formattedFrac}`;
  }

  static roundHalfEven(val: bigint, targetDecimals: number): bigint {
    if (targetDecimals >= QuotationMath.INTERNAL_SCALE) {
      return val;
    }

    const diff = BigInt(QuotationMath.INTERNAL_SCALE - targetDecimals);
    const divisor = 10n ** diff;
    const half = divisor / 2n;
    let quotient = val / divisor;
    const remainder = val % divisor;

    if (val >= 0n) {
      if (remainder > half) {
        quotient += 1n;
      } else if (remainder === half) {
        if ((quotient & 1n) === 1n) {
          quotient += 1n;
        }
      }
    } else {
      const absRem = -remainder;
      const absQuotient = quotient < 0n ? -quotient : quotient;
      if (absRem > half) {
        quotient -= 1n;
      } else if (absRem === half) {
        if ((absQuotient & 1n) === 1n) {
          quotient -= 1n;
        }
      }
    }

    return quotient * divisor;
  }

  static mul(a: bigint, b: bigint): bigint {
    return (a * b) / QuotationMath.INTERNAL_FACTOR;
  }

  static div(a: bigint, b: bigint): bigint {
    if (b === 0n) {
      throw new Error('QuotationMath: Division by zero');
    }
    return (a * QuotationMath.INTERNAL_FACTOR) / b;
  }

  static add(a: bigint, b: bigint): bigint {
    return a + b;
  }

  static sub(a: bigint, b: bigint): bigint {
    return a - b;
  }
}
