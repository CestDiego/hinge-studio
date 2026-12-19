# Gallery posts

Each folder holds the artwork and credit for one post. The viewer applies the artwork to one of nine built-in scenes. [Submit through GitHub](https://github.com/CestDiego/hinge-studio/issues/new?template=submit.yml) or [open a pull request](../CONTRIBUTING.md).

## Example

Create a folder called `posts/blue-moon/` and give it exactly two files. Use `artwork.jpg` for your image and `post.json` for the following information.

```json
{
  "title": "Moonrise",
  "author": "Zoë",
  "template": "echo"
}
```

Use a unique folder name up to 48 characters long. Stick to lowercase ASCII letters, digits and single hyphens between words. The folder name becomes part of the permanent link, such as `#post-blue-moon`. Keep it stable if you update the artwork.

The title and display name are required. Use one line of plain text for each, up to 60 characters for the title and 40 for the name. You can use a pseudonym. Include only those fields and a template ID in the JSON, up to 4 KiB in total.

| Object | Template IDs | Image shape |
| --- | --- | --- |
| Travel miniature | `guilin`, `cusco`, `tokyo` | Square |
| Record sleeve | `tide`, `flare`, `echo` | Square |
| Tea tin | `matcha`, `oolong`, `hibiscus` | Wide, 5 × 2 with the front at the center |

Use an upright sRGB JPEG up to 2 MiB, with neither side longer than 2048 pixels. The viewer crops from the center. Export a fresh JPEG with **Save artwork** and check it for sensitive details before uploading. GitHub stores the submitted file publicly. The build strips JPEG comments and application metadata from the copy served in the gallery.

Run `node scripts/gallery.mjs` from the repository root to check the posts. This rebuilds `dist/gallery.json` and `dist/posts/`. Only JPEGs and the generated list of titles, credits, templates, IDs and artwork paths go into the published gallery.
