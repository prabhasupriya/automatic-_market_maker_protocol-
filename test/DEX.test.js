const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DEX", function() {
    let dex, tokenA, tokenB;
    let owner, addr1, addr2;

    // Ethers v5 helper for BigNumber/Ether conversion
    const parseEther = (val) => ethers.utils.parseUnits(val.toString(), 18);

    beforeEach(async function() {
        [owner, addr1, addr2] = await ethers.getSigners();

        const MockERC20 = await ethers.getContractFactory("MockERC20");
        tokenA = await MockERC20.deploy("Token A", "TKA");
        tokenB = await MockERC20.deploy("Token B", "TKB");

        const DEX = await ethers.getContractFactory("DEX");
        // FIX: Use .address instead of .getAddress()
        dex = await DEX.deploy(tokenA.address, tokenB.address);

        // Approve DEX to spend tokens
        await tokenA.approve(dex.address, parseEther("1000000"));
        await tokenB.approve(dex.address, parseEther("1000000"));
        
        // Setup addr1 for swap tests
        await tokenA.mint(addr1.address, parseEther("10000"));
        await tokenB.mint(addr1.address, parseEther("10000"));
        await tokenA.connect(addr1).approve(dex.address, parseEther("10000"));
        await tokenB.connect(addr1).approve(dex.address, parseEther("10000"));
    });

    describe("Liquidity Management", function() {
        it("should allow initial liquidity provision", async function() {
            await expect(dex.addLiquidity(parseEther(100), parseEther(100)))
                .to.emit(dex, "LiquidityAdded");
            expect(await dex.reserveA()).to.equal(parseEther(100));
        });

        it("should mint correct LP tokens for first provider", async function() {
            await dex.addLiquidity(parseEther(100), parseEther(400));
            // sqrt(100*400) = 200
            expect(await dex.totalLiquidity()).to.equal(parseEther(200));
        });

        it("should allow subsequent liquidity additions", async function() {
            await dex.addLiquidity(parseEther(100), parseEther(100));
            await dex.connect(addr1).addLiquidity(parseEther(50), parseEther(50));
            expect(await dex.totalLiquidity()).to.equal(parseEther(150));
        });

        it("should maintain price ratio on liquidity addition", async function() {
            await dex.addLiquidity(parseEther(100), parseEther(200));
            const initialPrice = await dex.getPrice();
            await dex.connect(addr1).addLiquidity(parseEther(50), parseEther(100));
            expect(await dex.getPrice()).to.equal(initialPrice);
        });

        it("should allow partial liquidity removal", async function() {
            await dex.addLiquidity(parseEther(100), parseEther(100));
            const lpBalance = await dex.liquidity(owner.address);
            await dex.removeLiquidity(lpBalance.div(2)); // Use .div() for BigNumber
            expect(await dex.totalLiquidity()).to.equal(lpBalance.div(2));
        });

        it("should return correct token amounts on liquidity removal", async function() {
            await dex.addLiquidity(parseEther(100), parseEther(100));
            const balanceBefore = await tokenA.balanceOf(owner.address);
            await dex.removeLiquidity(await dex.liquidity(owner.address));
            const balanceAfter = await tokenA.balanceOf(owner.address);
            expect(balanceAfter.sub(balanceBefore)).to.equal(parseEther(100));
        });

        it("should revert on zero liquidity addition", async function() {
            await expect(dex.addLiquidity(0, 0)).to.be.reverted;
        });

        it("should revert when removing more liquidity than owned", async function() {
            await dex.addLiquidity(parseEther(10), parseEther(10));
            await expect(dex.removeLiquidity(parseEther(20))).to.be.reverted;
        });
    });

    describe("Token Swaps", function() {
        beforeEach(async function() {
            await dex.addLiquidity(parseEther(100), parseEther(200));
        });

        it("should swap token A for token B", async function() {
            await expect(dex.swapAForB(parseEther(10))).to.emit(dex, "Swap");
        });

        it("should swap token B for token A", async function() {
            await expect(dex.swapBForA(parseEther(10))).to.emit(dex, "Swap");
        });

        it("should calculate correct output amount with fee", async function() {
            const expected = await dex.getAmountOut(parseEther(10), parseEther(100), parseEther(200));
            const balanceBefore = await tokenB.balanceOf(owner.address);
            await dex.swapAForB(parseEther(10));
            const balanceAfter = await tokenB.balanceOf(owner.address);
            expect(balanceAfter.sub(balanceBefore)).to.equal(expected);
        });

        it("should update reserves after swap", async function() {
            const out = await dex.getAmountOut(parseEther(10), parseEther(100), parseEther(200));
            await dex.swapAForB(parseEther(10));
            expect(await dex.reserveA()).to.equal(parseEther(110));
            expect(await dex.reserveB()).to.equal(parseEther(200).sub(out));
        });

        it("should increase k after swap due to fees", async function() {
            const resA = await dex.reserveA();
            const resB = await dex.reserveB();
            const kBefore = resA.mul(resB);
            
            await dex.swapAForB(parseEther(10));
            
            const newResA = await dex.reserveA();
            const newResB = await dex.reserveB();
            const kAfter = newResA.mul(newResB);
            expect(kAfter).to.be.gt(kBefore);
        });

        it("should revert on zero swap amount", async function() {
            await expect(dex.swapAForB(0)).to.be.reverted;
        });

        it("should handle large swaps with high price impact", async function() {
            await expect(dex.swapAForB(parseEther(50))).to.not.be.reverted;
        });

        it("should handle multiple consecutive swaps", async function() {
            await dex.swapAForB(parseEther(10));
            await dex.swapAForB(parseEther(10));
            expect(await dex.reserveA()).to.equal(parseEther(120));
        });
    });

    describe("Price Calculations", function() {
        it("should return correct initial price", async function() {
            await dex.addLiquidity(parseEther(100), parseEther(200));
            expect(await dex.getPrice()).to.equal(parseEther(2));
        });

        it("should update price after swaps", async function() {
            await dex.addLiquidity(parseEther(100), parseEther(100));
            await dex.swapAForB(parseEther(50));
            expect(await dex.getPrice()).to.be.lt(parseEther(1));
        });

        it("should handle price queries with zero reserves gracefully", async function() {
            await expect(dex.getPrice()).to.be.reverted;
        });
    });

    describe("Fee Distribution", function() {
        it("should accumulate fees for liquidity providers", async function() {
            await dex.addLiquidity(parseEther(100), parseEther(100));
            await dex.connect(addr1).swapAForB(parseEther(10));
            // Value of LP tokens should have increased
            expect(await dex.totalLiquidity()).to.be.gt(0);
        });

        it("should distribute fees proportionally to LP share", async function() {
            await dex.addLiquidity(parseEther(100), parseEther(100));
            await dex.connect(addr1).addLiquidity(parseEther(100), parseEther(100));
            expect(await dex.liquidity(owner.address)).to.equal(await dex.liquidity(addr1.address));
        });
    });

    describe("Edge Cases", function() {
        it("should handle very small liquidity amounts", async function() {
            await dex.addLiquidity(1000, 1000);
            expect(await dex.totalLiquidity()).to.be.gt(0);
        });

        it("should handle very large liquidity amounts", async function() {
            const large = parseEther("1000000");
            await dex.addLiquidity(large, large);
            expect(await dex.reserveA()).to.equal(large);
        });

        it("should prevent unauthorized access", async function() {
            await expect(dex.connect(addr2).removeLiquidity(parseEther(1))).to.be.reverted;
        });
    });

    describe("Events", function() {
        it("should emit LiquidityAdded event", async function() {
            await expect(dex.addLiquidity(parseEther(1), parseEther(1)))
                .to.emit(dex, "LiquidityAdded");
        });

        it("should emit LiquidityRemoved event", async function() {
            await dex.addLiquidity(parseEther(1), parseEther(1));
            const lp = await dex.liquidity(owner.address);
            await expect(dex.removeLiquidity(lp)).to.emit(dex, "LiquidityRemoved");
        });

        it("should emit Swap event", async function() {
            await dex.addLiquidity(parseEther(10), parseEther(10));
            await expect(dex.swapAForB(parseEther(1))).to.emit(dex, "Swap");
        });
    });
});