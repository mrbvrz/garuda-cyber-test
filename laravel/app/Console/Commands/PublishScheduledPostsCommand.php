<?php

namespace App\Console\Commands;

use App\Models\Post;
use Illuminate\Console\Command;

class PublishScheduledPostsCommand extends Command
{
    /**
     * The name and signature of the console command.
     */
    protected $signature = 'posts:publish-scheduled';

    /**
     * The console command description.
     */
    protected $description = 'Promote scheduled posts whose publication timestamp has passed to published.';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $promoted = Post::promoteDueScheduledPosts();

        if ($promoted > 0) {
            $this->info("Published {$promoted} due scheduled post(s).");
        }

        return self::SUCCESS;
    }
}
