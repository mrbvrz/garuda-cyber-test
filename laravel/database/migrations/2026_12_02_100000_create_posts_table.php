<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('posts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->index()->constrained('users')->cascadeOnDelete();
            $table->string('title', 255);
            $table->string('slug')->nullable()->unique();
            $table->string('subtitle')->nullable();
            $table->text('content');
            $table->text('header_image')->nullable();
            $table->string('category', 100)->nullable();
            $table->json('tags')->nullable();
            $table->string('meta_title', 255)->nullable();
            $table->text('meta_description')->nullable();
            $table->string('status', 20)->default('published')->index();
            $table->timestamp('published_at')->nullable()->index();
            $table->unsignedBigInteger('views_count')->default(0)->index();
            $table->timestamps();
        });

        Schema::create('post_daily_views', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('post_id')->constrained('posts')->cascadeOnDelete();
            $table->date('viewed_date')->index();
            $table->unsignedBigInteger('views_count')->default(0);
            $table->timestamps();

            $table->unique(['post_id', 'viewed_date']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('post_daily_views');
        Schema::dropIfExists('posts');
    }
};
