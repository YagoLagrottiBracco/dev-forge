import { Injectable, Logger } from '@nestjs/common';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

@Injectable()
export class CommandTool {
    private readonly logger = new Logger(CommandTool.name);

    /**
     * Execute a shell command in a specific directory.
     * @param command The command to execute (e.g., 'npm test')
     * @param cwd The directory to execute in
     */
    async execute(command: string, cwd: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
        this.logger.log(`Executing command in ${cwd}: ${command}`);
        try {
            const { stdout, stderr } = await execAsync(command, { cwd });
            return { stdout, stderr, exitCode: 0 };
        } catch (error: any) {
            this.logger.warn(`Command failed: ${command}`, error.message);
            return {
                stdout: error.stdout || '',
                stderr: error.stderr || error.message,
                exitCode: error.code || 1,
            };
        }
    }
}
