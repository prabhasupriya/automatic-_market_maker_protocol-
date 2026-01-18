# DEX AMM Project

## Overview
This project is a Decentralized Exchange (DEX) based on the Automated Market Maker (AMM) protocol. It enables automated, permissionless trading between two ERC-20 tokens using a liquidity pool model, eliminating the need for traditional order books.

## Features
- **Initial and subsequent liquidity provision**: Facilitates the creation and expansion of token pools.
- **Liquidity removal**: Proportional share calculation for withdrawing assets.
- **Token swaps**: Automated trading using the constant product formula ($x \cdot y = k$).
- **0.3% trading fee**: Built-in fee mechanism to reward liquidity providers.
- **LP token minting and burning**: Internal accounting to track user ownership of the pool.

## Architecture
The system consists of a main **DEX contract** and **MockERC20 tokens**.
- **State Management**: Uses `reserveA` and `reserveB` to track pool balances internally for security and gas efficiency.
- **Version**: Built with Solidity 0.8.20 for native overflow protection.
- **OpenZeppelin**: Utilizes industry-standard `IERC20` and `Math` libraries for secure operations.

## Mathematical Implementation

### 1. Constant Product Formula
The DEX implements the $x \cdot y = k$ invariant. This ensures that the product of the reserves remains constant during a swap (before fees).



### 2. Initial Liquidity (First Provider)
The first liquidity provider sets the initial price and receives LP tokens based on the geometric mean:
$$\text{liquidityMinted} = \sqrt{\text{amountA} \cdot \text{amountB}}$$

### 3. Subsequent Liquidity Addition
To prevent price manipulation, subsequent deposits must maintain the current pool ratio:
$$\text{amountB\_required} = \frac{\text{amountA} \cdot \text{reserveB}}{\text{reserveA}}$$

LP tokens are minted proportionally to the share of the pool:
$$\text{liquidityMinted} = \frac{\text{amountA} \cdot \text{totalLiquidity}}{\text{reserveA}}$$

### 4. Liquidity Removal
When a user burns LP tokens, they receive a proportional share of the reserves:
$$\text{amountA} = \frac{\text{liquidityBurned} \cdot \text{reserveA}}{\text{totalLiquidity}}$$
$$\text{amountB} = \frac{\text{liquidityBurned} \cdot \text{reserveB}}{\text{totalLiquidity}}$$

### 5. Token Swaps (with 0.3% fee)
Trading fees are applied to the input amount. We use 997/1000 to represent a 99.7% multiplier (0.3% fee):

- **amountInWithFee** = `amountIn * 997`
- **numerator** = `amountInWithFee * reserveOut`
- **denominator** = `(reserveIn * 1000) + amountInWithFee`

$$\text{amountOut} = \frac{\text{numerator}}{\text{denominator}}$$

> **Note:** This implementation ensures that the fee remains in the pool, causing the constant $k$ to increase slightly with every trade, benefiting all liquidity providers.
### Constant Product Formula
The implementation ensures that the product of the reserves remains constant (invariant) during swaps:
$$x \cdot y = k$$

Where $x$ is `reserveA` and $y$ is `reserveB`.

### Fee Calculation
A **0.3% fee** is applied to every swap. This fee is calculated before the swap logic to ensure the pool's $k$ value increases slightly over time, benefiting LPs:
- `amountInWithFee = amountIn * 997`
- `numerator = amountInWithFee * reserveOut`
- `denominator = (reserveIn * 1000) + amountInWithFee`
- `amountOut = numerator / denominator`

### LP Token Minting
- **First Provider**: Receives liquidity tokens equal to the geometric mean of the deposited amounts: 
  $$\sqrt{\text{amountA} \cdot \text{amountB}}$$
- **Subsequent Providers**: Must provide tokens in the current pool ratio. Tokens are minted proportionally: 
  $$\text{liquidityMinted} = \frac{\text{amountA} \cdot \text{totalLiquidity}}{\text{reserveA}}$$

## Setup Instructions

### Prerequisites
- Docker and Docker Compose installed
- Git

### Installation
1. Clone the repository:
```bash
git clone <https://github.com/prabhasupriya/automatic-_market_maker_protocol-.git>
cd dex-amm
Start Docker environment:

Bash

docker-compose up -d
Compile contracts:

Bash

docker-compose exec app npx hardhat compile
Run tests:

Bash

docker-compose exec app npx hardhat test
Check coverage:

Bash

docker-compose exec app npx hardhat coverage
Stop Docker:

Bash

docker-compose down
Running Tests Locally (without Docker)
Bash

npm install
npx hardhat compile
npx hardhat test
Contract Addresses
Currently localized for Hardhat Network (ChainID: 31337). No public testnet deployment.

Known Limitations
Slippage Protection: Does not include a minAmountOut parameter for users to set slippage tolerance.

Fixed Pair: The contract only supports the two tokens set during the constructor.

Security Considerations
Checks-Effects-Interactions: Reserves are updated before external token transfers.

Validation: All public functions require non-zero inputs to prevent division by zero or empty transactions.

Standard Libraries: Uses OpenZeppelin's math utilities for precision.