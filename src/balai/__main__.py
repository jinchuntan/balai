"""CLI entry point: python -m balai --transport local"""

import asyncio
import sys


def main():
    from balai.run import run
    asyncio.run(run())


if __name__ == "__main__":
    main()
